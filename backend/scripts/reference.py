"""Reference descriptions only. Never insert users, diagnoses or historical events."""

from app.database import now
from app.schemas import Disease

REFERENCES = (
    (
        "Cotton Leaf Curl Disease",
        "Affected leaves may curl and develop unusually thick veins. Severe cases can stunt the plant.",
        "https://ccri.gov.pk/AJPS_2017022813543989.pdf#page=4",
    ),
    (
        "Bacterial Blight",
        "Look for angular marks that initially appear wet and may darken as the leaf tissue changes.",
        "https://guide.utcrops.com/cotton/cotton-foliar-diseases/key/",
    ),
    (
        "Alternaria Leaf Spot",
        "Dry grey or brown marks can occur on young cotton or on plants nearing maturity. Other leaf spots can look similar.",
        "https://www.insidecotton.com/sites/default/files/article-files/Dryland_Cotton_Production.pdf#page=75",
    ),
)


def seed(db):
    count = 0
    for name, symptoms, source in REFERENCES:
        item = Disease(
            name=name,
            symptoms=symptoms,
            source=source,
            treatment="Ask a local agricultural extension specialist to confirm the cause before choosing a treatment.",
        )
        stamp = now()
        result = db.diseases.update_one(
            {"name": name},
            {
                "$setOnInsert": {
                    **item.model_dump(),
                    "created_at": stamp,
                    "updated_at": stamp,
                }
            },
            upsert=True,
        )
        count += int(result.upserted_id is not None)
    return count
