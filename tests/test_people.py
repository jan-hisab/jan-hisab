"""Private people have initials on the site; firms and public bodies their name."""
import json

import pytest

from janhisab import india, people
from tests.test_india import fill, table

NAMES = [f"{a} {b}" for a in ("Ramesh", "Suresh", "Anita", "Kumar", "Bal", "Promod") for b in ("Kumar", "Patel", "Singh", "Devi", "Reddy", "Yadav")]


@pytest.fixture(scope="module")
def who():
    return people.People(NAMES)


@pytest.mark.parametrize("name, shown", [
    ("RAMESH KUMAR PATEL", "R K P"), ("Shri Ramesh Patel", "R P"), ("M/s Ramesh Patel", "R P"), ("RAMESH PATEL CONTRACTOR", "R P"), ("Ramesh Patel Constractor", "R P"),
    ("Suresh S/o Ramesh Patel", "S R P"), ("Suresh son of Ramesh", "S R"), ("PROMOD KUMAR SINGH", "P K S"), ("Bal Kumar Yadav", "B K Y"), ("K Ramesh", "K R"), ("Nimbannappa", "N"), ("Ramesh Kumar98", "R K"),
])
def test_people(who, name, shown):
    assert who.shown(name) == shown


@pytest.mark.parametrize("name", ["Patel Traders", "RAMESH TREDERS", "Ramesh Kumar Contruction", "MAHA LAXMI ENTER PRISES", "R K Construction", "Alam Brothers", "Patel and Sons", "Jai Mata Majur Sahkari Sanstha",
                                  "GRAM PANCHAYAT KUMAR", "Sarpanch Gram Panchyat Patel", "Village Council Hmunpui", "RCS", "Bal Vidya Mandir", "Gyan Ganga", "KRN CO", "Red Cross Soceity", "A & B", "Tarsama", "TARSAMA B", "SFC MULBHOOT LUNI", "Saraswati Sishu Mandir Kanti"])
def test_firms_and_bodies(who, name):
    assert who.shown(name) == name


def test_a_person_inside_another_name(who):
    assert who.shown("Patel Traders Prop. Suresh Patel") == "Patel Traders prop S P"
    assert who.shown("Verma Traders Suresh Kumar Patel") == "Verma Traders S K P" and who.shown("Verma Traders Kumar Nagar") == "Verma Traders Kumar Nagar"
    assert who.shown("PRESIDENT K RAMESH REDDY VLC BOMMAVARAM GP") == "PRESIDENT K R R VLC BOMMAVARAM GP"
    assert who.shown("SURESH KUMAR JUNIOR ENGINEER") == "S K JUNIOR ENGINEER" and who.shown("Executive Engineer PWD Patel") == "Executive Engineer PWD Patel"
    assert who.shown("Ramesh Patel [contact removed]") == "R P" and who.shown("[contact removed]") == who.shown(None) == ""
    assert who.shown("Ramesh Kumar Patel College", people.OFFICE) == "Ramesh Kumar Patel College"


def test_no_file_has_the_full_name(tmp_path):
    fill(tmp_path / "raw")
    base = {"STATE_NAME": "Bihar", "CONSTITUENCY": "GAYA", "TENURE": "18th Lok Sabha", "MP_NAME": "SHRI B KUMAR (18th Lok Sabha)"}
    ids = range(900, 907)
    table(tmp_path / "raw", "Bihar Two", "18th", "sanctioned", [{**base, "WORK_RECOMMENDATION_DTL_ID": i, "ACTIVITY_NAME": "10.2 Lighting", "WORK_DESCRIPTION": "High mast light", "IDA_NAME": "Gaya(DM)",
          "SANCTION_AMOUNT": 900000.0, "SANCTION_DATE": "05-Jan-2025", "WORK_STAGE": "x"} for i in ids])
    table(tmp_path / "raw", "Bihar Two", "18th", "payments", [{**base, "WORK_RECOMMENDATION_DTL_ID": i, "VENDOR_NAME": "Zorawar Quillfeather", "VENDOR_ID": 8, "IA_NAME": "DPO GAYA",
          "FUND_DISBURSED_AMT": 900000.0, "EXPENDITURE_DATE": "05-Feb-2025"} for i in ids])
    table(tmp_path / "raw", "Bihar Two", "18th", "allocated", [{**base, "ALLOCATED_AMT": 1e7}])
    india.build(tmp_path / "raw", tmp_path / "out")
    text = {f: f.read_text(encoding="utf-8") for f in (tmp_path / "out").rglob("*.json")}
    assert not [f for f, t in text.items() if "quillfeather" in t.lower() or "zorawar" in t.lower()]
    seat = json.loads(text[tmp_path / "out" / "seat" / "bihar.gaya.json"])
    assert seat["net"]["n"]["p-8"][0] == "Z Q"
    q, = seat["questions"]
    assert q["block"]["who"] == ["Z Q"]
