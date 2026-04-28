import pandas as pd
df = pd.read_csv("dataset.csv")

# Improve label
def better_label(row):
    # Adjusted weights for the requested hierarchy: 
    # assessment_score (0.5) > skill_gap_count (0.3) > resume_score (0.2)
    val = (row["assessment_score"] * 0.5) + (row["resume_score"] * 0.2) - (min(row["skill_gap_count"] / 10.0, 1.0) * 0.3)
    
    if val > 0.65:
        return 2
    elif val > 0.35:
        return 1
    else:
        return 0

df["readiness_level"] = df.apply(better_label, axis=1)

df.to_csv("dataset_improved.csv", index=False)