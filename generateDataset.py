import pandas as pd
import random

data = []

for i in range(1000):
    assessment_score = round(random.uniform(0.1, 1.0), 2)
    mastery_ratio = round(random.uniform(0.1, 1.0), 2)
    resume_score = round(random.uniform(0.1, 1.0), 2)
    prev_attempts = random.randint(0, 5)
    avg_difficulty = round(random.uniform(1, 4), 2)
    skill_gap_count = random.randint(0, 10)

    # Track encoding (one-hot style simplified)
    track_id = random.choice([0, 1])  # 0 = Backend, 1 = Data Science

    # 🎯 Label logic (IMPORTANT - realistic relationships)
    if assessment_score > 0.75 and skill_gap_count < 3:
        readiness = 2  # Ready
    elif assessment_score > 0.5:
        readiness = 1  # Intermediate
    else:
        readiness = 0  # Beginner

    data.append([
        assessment_score,
        mastery_ratio,
        resume_score,
        prev_attempts,
        avg_difficulty,
        skill_gap_count,
        track_id,
        readiness
    ])

df = pd.DataFrame(data, columns=[
    "assessment_score",
    "mastery_ratio",
    "resume_score",
    "prev_attempts",
    "avg_difficulty",
    "skill_gap_count",
    "track_id",
    "readiness_level"
])

df.to_csv("dataset.csv", index=False)

print("✅ Dataset generated: dataset.csv")