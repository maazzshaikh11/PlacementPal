import sys
import json
import xgboost as xgb
import numpy as np
import os

# Set path to the script's directory to find model files
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "model.json")
FEATURES_PATH = os.path.join(BASE_DIR, "feature_order.json")

def predict():
    try:
        # 1. Load model and feature order
        if not os.path.exists(MODEL_PATH):
            raise FileNotFoundError(f"Model file missing: {MODEL_PATH}")

        booster = xgb.Booster()
        booster.load_model(MODEL_PATH)
        
        if not os.path.exists(FEATURES_PATH):
            raise FileNotFoundError(f"Features file missing: {FEATURES_PATH}")

        with open(FEATURES_PATH, "r") as f:
            feature_order = json.load(f)
            
        # 2. Read input from CLI argument OR stdin
        if len(sys.argv) > 1:
            raw_input = sys.argv[1]
        else:
            raw_input = sys.stdin.read()
            
        input_data = json.loads(raw_input)
        
        # 3. Align input features with the model's expected order
        features = []
        for feat in feature_order:
            val = input_data.get(feat, 0)
            features.append(val)
            
        features_array = np.array(features).reshape(1, -1)
        
        # 4. Get prediction and probability (confidence)
        dmatrix = xgb.DMatrix(features_array, feature_names=feature_order)
        raw_pred = booster.predict(dmatrix)

        # Multi-class objective typically returns probabilities per class
        if isinstance(raw_pred, np.ndarray) and raw_pred.ndim == 2:
            probabilities = raw_pred[0]
            prediction = int(np.argmax(probabilities))
            confidence = float(np.max(probabilities))
        else:
            # Binary/regression-like output fallback
            scalar_pred = float(np.ravel(raw_pred)[0])
            prediction = int(round(scalar_pred))
            prediction = max(0, min(prediction, 2))
            probabilities = np.array([0.0, 0.0, 0.0], dtype=float)
            probabilities[prediction] = 1.0
            confidence = 1.0
        
        # 5. Map prediction to label
        levels = ["Beginner", "Intermediate", "Ready"]
        level = levels[prediction] if 0 <= prediction < len(levels) else "Intermediate"
        
        # 6. Model Explainability (Contribution Factors)
        importance = booster.get_score(importance_type='gain')
        
        # Map importance to human-readable names
        feature_importance = []
        for i, feat in enumerate(feature_order):
            # Key in get_score is 'f0', 'f1', etc. based on index
            score = importance.get(feat, importance.get(f'f{i}', 0))
            feature_importance.append({
                "feature": feat,
                "importance": float(score),
                "value": features[i]
            })
            
        # Sort by importance
        feature_importance.sort(key=lambda x: x['importance'], reverse=True)
        top_factors = feature_importance[:3]

        # 7. Return JSON result
        result = {
            "level": level,
            "confidence": round(confidence * 100, 2),
            "raw_prediction": int(prediction),
            "probabilities": [round(float(p) * 100, 2) for p in probabilities],
            "top_factors": top_factors
        }
        
        print(json.dumps(result))
        
    except Exception as e:
        error_result = {
            "error": str(e),
            "status": "failed"
        }
        print(json.dumps(error_result))
        sys.exit(1)

if __name__ == "__main__":
    predict()
