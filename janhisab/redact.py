"""Remove private contact details that sometimes appear in free-text fields of official records
(e.g. a proposer's mobile number typed into a work description). Applied at download time, before
anything is stored, archived or published."""
import re

MARK = "[contact removed]"
_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
# any run of 10 or more digits, allowing single spaces, dots or hyphens between them, and an
# optional +91 / 0 prefix: mobile and landline numbers, Aadhaar, bank accounts
_LONG = re.compile(r"(?<![\w/])(?:\+?91[\s.-]?|0)?\d(?:[\s.-]?\d){9,}(?![\w/])")
# shorter landlines written with a label: "Ph. 07662-245678", "mob no 9876 54321"
_LABELLED = re.compile(r"(?i)\b(?:mob(?:ile)?|ph(?:one)?|tel|contact|cont|m\.?\s?no|मो|मोबाइल|फ़ोन|फोन)"
                       r"\.?\s*(?:no\.?|number|नं\.?|नंबर)?\s*[:.\-]?\s*\+?[\d][\d\s.-]{5,}\d")
# free-text fields only; identifiers such as WS/MP644/2024-2025/154674 are never touched
TEXT_FIELDS = {"WORK_DESCRIPTION", "Work description", "Work Description", "IA_NAME", "VENDOR_NAME",
               "Vendor Name", "title", "WORK"}


def text(s):
    if not isinstance(s, str):
        return s
    s = _EMAIL.sub(MARK, s)
    s = _LABELLED.sub(lambda m: re.sub(r"\+?[\d][\d\s.-]{5,}\d", MARK, m.group(0)), s)
    return _LONG.sub(MARK, s)


def record(r: dict) -> dict:
    return {k: (text(v) if k in TEXT_FIELDS else v) for k, v in r.items()}
