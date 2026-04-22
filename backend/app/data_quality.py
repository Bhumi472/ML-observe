import pandas as pd
import re
from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required
from models import get_db

data_quality_bp = Blueprint("data_quality", __name__)

@data_quality_bp.route("/analyze/<int:dataset_id>", methods=["GET"])
@jwt_required()
def analyze_data_quality(dataset_id):
    conn = get_db()
    cur = conn.cursor()

    try:
        # 🔹 Get dataset path
        cur.execute(
            "SELECT path FROM uploaded_datasets WHERE id = %s",
            (dataset_id,)
        )
        result = cur.fetchone()

        if not result:
            return jsonify({"error": "Dataset not found"}), 404

        file_path = result[0]

        # 🔹 Load dataset
        df = pd.read_csv(file_path)
        total_rows = len(df)

        # =========================
        # 🔹 1. Missing Values
        # =========================
        missing = df.isnull().sum()
        missing_percent = (missing / total_rows) * 100

        missing_data = [
            {"field": col, "percentage": round(missing_percent[col], 2)}
            for col in df.columns
        ]

        # =========================
        # 🔹 2. Duplicates
        # =========================
        duplicate_percent = round((df.duplicated().sum() / total_rows) * 100, 2)

        # =========================
        # 🔹 3. Outliers (Z-score)
        # =========================
        outlier_count = 0
        for col in df.select_dtypes(include=['number']).columns:
            mean = df[col].mean()
            std = df[col].std()

            if std != 0:
                outliers = df[(df[col] > mean + 3*std) | (df[col] < mean - 3*std)]
                outlier_count += len(outliers)

        outlier_percent = round((outlier_count / total_rows) * 100, 2)

        # =========================
        # 🔹 4. Schema Validation (IMPROVED 🔥)
        # =========================
        schema_issues = []
        invalid_cells = 0

        for col in df.columns:
            # Numeric columns
            if df[col].dtype in ['int64', 'float64']:
                invalid_cells += df[col].isnull().sum()

            # String columns
            else:
                invalid_cells += df[col].apply(lambda x: isinstance(x, str)).value_counts().get(False, 0)

            # 🔹 Rule-based checks
            if col.lower() == "age":
                invalid_age = df[(df[col] < 0) | (df[col] > 100)]
                if len(invalid_age) > 0:
                    schema_issues.append({
                        "type": "Invalid Age",
                        "field": col,
                        "count": len(invalid_age),
                        "severity": "warning"
                    })

            if col.lower() == "email":
                invalid_email = df[~df[col].astype(str).str.contains("@", na=False)]
                if len(invalid_email) > 0:
                    schema_issues.append({
                        "type": "Invalid Email Format",
                        "field": col,
                        "count": len(invalid_email),
                        "severity": "warning"
                    })

        total_cells = total_rows * len(df.columns)
        schema_invalid_percent = round((invalid_cells / total_cells) * 100, 2)
        schema_valid = 100 - schema_invalid_percent

        schema_data = [
            {"name": "Valid", "value": schema_valid},
            {"name": "Invalid", "value": schema_invalid_percent}
        ]

        # =========================
        # 🔹 5. Quality Metrics
        # =========================
        quality_metrics = [
            {"category": "Missing Values", "value": round(missing_percent.mean(), 2), "status": "good"},
            {"category": "Duplicates", "value": duplicate_percent, "status": "good"},
            {"category": "Outliers", "value": outlier_percent, "status": "warning"},
            {"category": "Schema Valid", "value": schema_valid, "status": "good"}
        ]

        # =========================
        # 🔹 6. Issues
        # =========================
        issues = []

        # Missing issues
        for col in df.columns:
            if missing_percent[col] > 0:
                issues.append({
                    "type": "Missing Values",
                    "field": col,
                    "count": int(missing[col]),
                    "percentage": round(missing_percent[col], 2),
                    "severity": "warning"
                })

        # Add schema issues
        issues.extend(schema_issues)

        return jsonify({
            "success": True,
            "quality_metrics": quality_metrics,
            "missing_values": missing_data,
            "schema_data": schema_data,
            "issues": issues
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500

    finally:
        cur.close()
        conn.close()