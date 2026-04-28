import pandas as pd
import xgboost as xgb
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score
import json

# 1. Load the improved dataset
df = pd.read_csv("dataset_improved.csv")

# 2. Split features and target
X = df.drop("readiness_level", axis=1)
y = df["readiness_level"]

# 3. Train/Test split
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

# 4. Initialize and train model
model = xgb.XGBClassifier(
    n_estimators=150,
    max_depth=5,
    learning_rate=0.08
)

model.fit(X_train, y_train)

# 5. Predict and check accuracy
y_pred = model.predict(X_test)
accuracy = accuracy_score(y_test, y_pred)
print(f"Accuracy: {accuracy:.4f}")

# 6. Check Feature Importance (VERY IMPORTANT)
print("\nFeature Importance:")
importance = dict(zip(X.columns, model.feature_importances_))
for feature, val in sorted(importance.items(), key=lambda item: item[1], reverse=True):
    print(f"{feature}: {val:.4f}")

# 7. Save Model
model.save_model("model.json")
print("\nModel saved as model.json")

# 8. Save/Print feature order (CRITICAL for Node.js)
feature_order = X.columns.tolist()
print("\nFeature Order (MUST be identical in Node.js):")
print(feature_order)

# Save feature order to a separate file for reference
with open("feature_order.json", "w") as f:
    json.dump(feature_order, f)

# 9. Test Prediction (Before Backend)
sample = X.iloc[0].values.reshape(1, -1)
prediction = model.predict(sample)
print(f"\nSample Prediction (Row 0): {prediction[0]}")
