from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from models import get_db
import pandas as pd
import numpy as np
from scipy import stats
from datetime import datetime

auto_drift_bp = Blueprint("auto_drift", __name__)


# =========================
# DRIFT FUNCTIONS
# =========================
def ks_test(a, b):
    stat, _ = stats.ks_2samp(a, b)
    return float(stat)


def psi(ref, curr, bins=10):
    ref_hist, bins = np.histogram(ref, bins=bins)
    curr_hist, _ = np.histogram(curr, bins=bins)

    ref_dist = ref_hist / len(ref)
    curr_dist = curr_hist / len(curr)

    ref_dist = np.where(ref_dist == 0, 0.0001, ref_dist)
    curr_dist = np.where(curr_dist == 0, 0.0001, curr_dist)

    return float(np.sum((curr_dist - ref_dist) * np.log(curr_dist / ref_dist)))


# =========================
# AUTO RUN DRIFT (LATEST 2 DATASETS)
# =========================
@auto_drift_bp.route("/run", methods=["GET"])
@jwt_required()
def auto_run_drift():
    user_id = get_jwt_identity()

    conn = get_db()
    cur = conn.cursor()

    try:
        # Get last 2 datasets automatically
        cur.execute("""
            SELECT id, path FROM uploaded_datasets
            WHERE user_id=%s
            ORDER BY id DESC
            LIMIT 2
        """, (user_id,))

        rows = cur.fetchall()

        if len(rows) < 2:
            return jsonify({"error": "Need at least 2 datasets"}), 400

        curr_path = rows[0][1]
        ref_path = rows[1][1]

        ref_df = pd.read_csv(ref_path)
        curr_df = pd.read_csv(curr_path)

        common = list(set(ref_df.columns) & set(curr_df.columns))
        numeric = [c for c in common if np.issubdtype(ref_df[c].dtype, np.number)]

        results = []

        for col in numeric:
            ref = ref_df[col].dropna()
            curr = curr_df[col].dropna()

            if len(ref) == 0 or len(curr) == 0:
                continue

            score = psi(ref, curr)

            results.append({
                "feature_name": col,
                "drift_score": score,
                "drift_detected": score > 0.15
            })

        # store automatically
        cur.execute("DELETE FROM drift_logs WHERE user_id=%s", (user_id,))

        for r in results:
            cur.execute("""
                INSERT INTO drift_logs (feature_name, drift_score, user_id, detected_at)
                VALUES (%s,%s,%s,%s)
            """, (r["feature_name"], r["drift_score"], user_id, datetime.now()))

        conn.commit()

        return jsonify({
            "success": True,
            "auto": True,
            "drift_results": results
        })

    finally:
        cur.close()
        conn.close()