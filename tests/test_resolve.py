"""Who is who: a shared name is not enough to call two payees one."""
import pandas as pd
import pytest

from janhisab import resolve, standout


def crowd():
    """Payees of one state: many people with common names, firms with ordinary ones, thirty offices."""
    first = ["Rajendra", "Sunita", "Manoj", "Geeta", "Ashok", "Rekha", "Vinod", "Mamta", "Gopal", "Anita"]
    last = ["Singh", "Devi", "Kumar", "Yadav"]
    word = ["Shiv", "Ganesh", "Durga", "Balaji", "Laxmi", "Krishna", "Jai Hind", "Bharat", "Om", "Royal"]
    kind = ["Construction", "Enterprises", "Traders", "Suppliers"]
    rows = []
    for i in range(1200):
        rows.append((f"p{i}", f"{first[i % 10]} {last[(i // 10) % 4]}", i % 30))
        rows.append((f"f{i}", f"{word[i % 10]} {kind[(i // 10) % 4]}", (i * 7) % 30))
    return rows


def find(*extra):
    rows = [*crowd(), *extra]
    pay = pd.DataFrame([{"vendor_id": i, "vendor_name": n, "ia": f"Office {o}", "district": f"D{o % 10}", "state": "bihar"} for i, n, o in rows])
    e, maybe = resolve.entities(pay, standout.kinds(pay), lambda n: standout._name(n, ()), standout._office, standout._VILLAGE)
    return dict(zip(pay.vendor_id, e)), {frozenset(m[:2]) for m in maybe}


def test_common_names_stay_apart():
    e, _ = find()
    assert len(set(e.values())) == 2400


@pytest.mark.parametrize("a, b, one", [
    (("Sadguru Sai Infra World", 3), ("SADGURU SAI INFRA WORLD.", 3), True),             # a rare name, one office
    (("Sadguru Sai Infra World", 3), ("Sadguru Sai Infra World", 4), False),             # no office in common: perhaps
    (("Nayan Lighting Pvt Ltd", 3), ("NAYAN LIGHTING PRIVATE LIMITED", 9), True),        # registered names are unique
    (("Nayan Labour Coop Society Ltd", 3), ("Nayan Labour Coop Society Ltd", 9), False),  # those of societies are not
    (("Vindhyavasini Constructions", 3), ("Vindhyawasini Constructions", 3), True),      # a slip of one letter
    (("Ravinder Thakral", 3), ("Rajinder Thakral", 3), False),                           # for people that is another name
    (("Rajendra Singh", 3), ("Rajendra Singh", 3), False),                               # two of very many
    (("Neelawati Thakral", 3), ("NILAVATI THAKRAL", 3), True),                            # the same sound
    (("Neelkanth Vindhyavasini Contructions", 3), ("M/s Nilkanth Vindhyawasini Construction", 3), True),
    (("G Durairaj", 3), ("DURAIRAJ G", 3), True),                                        # another order
    (("Neelawati Thakral", 3), ("NILAVATI THAKRAL", 4), False),                          # but not one office
    (("Shakuntla Thakral", 3), ("Shakuntala Thakral", 3), False),                        # a letter less: perhaps
    (("Junior Engg Thakral II", 3), ("Junior Engg Thakral III", 3), False),
    (("P K Buildcon", 3), ("K P Buildcon", 3), False),
    (("Ram Buildcon", 3), ("Rama Buildcon", 3), False),
])
def test_when_two_numbers_are_one_payee(a, b, one):
    e, maybe = find(("x", *a), ("y", *b))
    assert (e["x"] == e["y"]) is one


def test_a_letter_less_is_a_question_and_another_consonant_nothing():
    pair = lambda a, b: frozenset("xy") in find(("x", a, 3), ("y", b, 3))[1]  # noqa: E731
    assert pair("Shakuntla Thakral", "Shakuntala Thakral")
    assert not pair("Ravinder Thakral", "Rajinder Thakral") and not pair("Thakral Kumar", "Thakral Kumari")


def test_a_village_body_with_a_misspelt_office_word():
    e, _ = find(("x", "Gram Panchayat Ghoghri", 3), ("y", "GRAM PANCHYAT GHOGHRI", 3), ("z", "Gram Panchayat Ghoghra", 3))
    assert e["x"] == e["y"] != e["z"]


def test_a_weaker_match_is_only_a_question():
    e, maybe = find(("x", "Sadguru Sai Infra World", 3), ("y", "Sadguru Sai Infra World", 13))       # one district, two offices
    assert e["x"] != e["y"] and frozenset((e["x"], e["y"])) in maybe


def test_one_mp_in_two_terms():
    assert resolve.same_person("Dr. Rajesh Mishra", "Rajesh Mishra") and resolve.same_person("DILESHWAR KAMAIT", "Dileshwar  Kamait")
    assert not resolve.same_person("Kavita Singh", "Vijaylakshmi Devi") and not resolve.same_person("", "")


def test_a_person_decides():
    rows = [*crowd(), ("91", "Sadguru Sai Infra World", 3), ("92", "SADGURU SAI INFRA WORLD", 13), ("93", "Neelawati Thakral", 5), ("94", "NILAVATI THAKRAL", 5)]
    pay = pd.DataFrame([{"vendor_id": i, "vendor_name": n, "ia": f"Office {o}", "district": f"D{o % 10}", "state": "bihar"} for i, n, o in rows])

    def ask(**reviewed):
        e, maybe = resolve.entities(pay, standout.kinds(pay), lambda n: standout._name(n, ()), standout._office, standout._VILLAGE, reviewed)
        return dict(zip(pay.vendor_id, e)), {frozenset(m[:2]) for m in maybe}
    e, maybe = ask()
    assert e["91"] != e["92"] and {"91", "92"} in maybe and e["93"] == e["94"]            # one district: a hint; one office: joined
    e, maybe = ask(same=[["91", "92"], ["91", "777"]], different=[["93", "94"]])          # 777 is no longer in the record
    assert e["91"] == e["92"] and e["93"] != e["94"] and not {frozenset(("91", "92")), frozenset(("93", "94"))} & maybe
    e, maybe = ask(different=[["91", "92"]])
    assert e["91"] != e["92"] and {"91", "92"} not in maybe


def test_answers_are_kept_as_numbers(tmp_path):
    from janhisab import review
    f = tmp_path / "same.json"
    f.write_text('{"_note": "x", "same": [], "different": [["5", "6"]]}')
    assert review.save("same 90 12\nDifferent 3 4\nsame 6 5\nhello 1 2\n", f).startswith("3 answers")
    assert pd.read_json(f, typ="series")["same"] == [["12", "90"], ["5", "6"]] and pd.read_json(f, typ="series")["different"] == [["3", "4"]]
