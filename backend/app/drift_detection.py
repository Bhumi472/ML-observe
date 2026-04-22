from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
import pandas as pd
import numpy as np
from scipy import stats
from models import get_db
import os
from datetime import datetime

drift_bp = Blueprint("drift", __name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATASET_DIR = os.path.join(BASE_DIR, "uploads/datasets")


# =========================
# DRIFT FUNCTIONS
# =========================

def kolmogorov_smirnov_test(ref, curr):
    stat, p = stats.ks_2samp(ref, curr)
    return float(stat), float(p)


def population_stability_index(ref, curr, bins=10):
    ref_hist, bin_edges = np.histogram(ref, bins=bins)
    curr_hist, _ = np.histogram(curr, bins=bin_edges)

    ref_dist = ref_hist / len(ref)
    curr_dist = curr_hist / len(curr)

    ref_dist = np.where(ref_dist == 0, 0.0001, ref_dist)
    curr_dist = np.where(curr_dist == 0, 0.0001, curr_dist)

    psi = np.sum((curr_dist - ref_dist) * np.log(curr_dist / ref_dist))
    return float(psi)


def calculate_stats(data):
    return {
        "mean": float(np.mean(data)),
        "std": float(np.std(data))
    }


# =========================
# ANALYZE
# =========================

@drift_bp.route("/analyze", methods=["POST"])
@jwt_required()
def analyze_drift():
    user_id = get_jwt_identity()
    data = request.json

    ref_id = data.get("reference_dataset_id")
    curr_id = data.get("current_dataset_id")

    conn = get_db()
    cur = conn.cursor()

    try:
        # Get dataset paths
        cur.execute("SELECT path FROM uploaded_datasets WHERE id=%s AND user_id=%s", (ref_id, user_id))
        ref_path = cur.fetchone()[0]

        cur.execute("SELECT path FROM uploaded_datasets WHERE id=%s AND user_id=%s", (curr_id, user_id))
        curr_path = cur.fetchone()[0]

        ref_df = pd.read_csv(ref_path)
        curr_df = pd.read_csv(curr_path)

        # ✅ IMPORTANT: Take ONLY COMMON numeric columns
        common_cols = list(set(ref_df.columns).intersection(set(curr_df.columns)))
        numeric_cols = [col for col in common_cols if np.issubdtype(ref_df[col].dtype, np.number)]

        # ✅ AUTO CLEAR OLD LOGS (NO MANUAL DELETE NEEDED)
        cur.execute("DELETE FROM drift_logs WHERE user_id = %s", (user_id,))

        drift_results = []

        for col in numeric_cols:
            ref_data = ref_df[col].dropna()
            curr_data = curr_df[col].dropna()

            if len(ref_data) == 0 or len(curr_data) == 0:
                continue

            ks_stat, ks_p = kolmogorov_smirnov_test(ref_data, curr_data)
            psi = population_stability_index(ref_data, curr_data)

            drift_score = psi
            drift_detected = psi > 0.15

            result = {
                "feature_name": col,
                "drift_score": drift_score,
                "drift_detected": drift_detected,
                "ks_statistic": ks_stat,
                "ks_p_value": ks_p,
                "psi_score": psi,
                "reference_stats": calculate_stats(ref_data),
                "current_stats": calculate_stats(curr_data),
                "mean_change_percent": float(((curr_data.mean() - ref_data.mean()) / ref_data.mean()) * 100)
            }

            drift_results.append(result)

            # Save logs
            cur.execute(
                "INSERT INTO drift_logs (feature_name, drift_score, user_id, detected_at) VALUES (%s,%s,%s,%s)",
                (col, drift_score, user_id, datetime.now())
            )

        conn.commit()

        return jsonify({
            "success": True,
            "drift_results": drift_results
        })

    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500

    finally:
        cur.close()
        conn.close()


# =========================
# HISTORY (FILTERED)
# =========================

@drift_bp.route("/history", methods=["GET"])
@jwt_required()
def get_history():
    user_id = get_jwt_identity()

    days = request.args.get("days", 7, type=int)
    features = request.args.get("features", "")

    feature_list = set(features.split(",")) if features else set()

    conn = get_db()
    cur = conn.cursor()

    try:
        cur.execute("""
            SELECT feature_name, drift_score, detected_at
            FROM drift_logs
            WHERE user_id=%s AND detected_at >= NOW() - INTERVAL '%s days'
            ORDER BY detected_at DESC
        """, (user_id, days))

        logs = cur.fetchall()

        history = {}

        for f, score, time in logs:
            if feature_list and f not in feature_list:
                continue

            if f not in history:
                history[f] = []

            history[f].append({
                "drift_score": float(score),
                "timestamp": time.isoformat()
            })

        return jsonify({"history": history})

    finally:
        cur.close()
        conn.close()