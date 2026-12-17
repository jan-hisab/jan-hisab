# RTI toolkit / सूचना का अधिकार टूलकिट

Most of the detail Jan Hisab needs (unit prices, vendors, works lists, payments) is not
published online. The Right to Information Act, 2005 lets any Indian citizen ask for it.

> **Check before filing:** fees, payment modes and addresses below are a guide only. Confirm them on the
> department's own website or with the Public Information Officer (PIO). Rules change.

## Which template to use

| What you want | Template | Send to |
|---|---|---|
| MLA fund works in an assembly seat | [01-mla-fund-works](01-mla-fund-works.md) | PIO, Collector office (District Planning / Statistics officer, जिला योजना एवं सांख्यिकी अधिकारी) of the district |
| MP fund (MPLADS) works | [02-mplads-works](02-mplads-works.md) | PIO, Collector office of the MP's nodal district |
| An office's purchases (furniture, electronics, vehicles…) | [03-purchase-register](03-purchase-register.md) | PIO of that office or department |
| No reply in 30 days, or an unsatisfactory reply | [04-first-appeal](04-first-appeal.md) | First Appellate Authority of the same office |

Each template is bilingual. Send it in **one** language: Hindi is often answered faster in Madhya Pradesh.

## How to file in Madhya Pradesh (summary)

1. **Who can file:** any Indian citizen. Organisations cannot; a volunteer files in their own name.
2. **Fee:** usually **₹10** for a state government office (cash against receipt, Indian Postal Order, demand draft,
   or as the office accepts). **BPL card holders are exempt**: attach a copy of the card.
3. **Copy charges:** often ₹2 per page. The PIO will tell you the amount before sending.
4. **How to send:** by hand (get a stamped receipt) or Registered Post / Speed Post (keep the receipt).
   Central bodies (e.g. MoSPI for MPLADS policy) accept online RTIs at rtionline.gov.in. Check whether the
   MP department you need accepts online applications.
5. **Deadline:** the PIO must reply within **30 days** (Section 7(1)).
6. **If not satisfied:** first appeal within **30 days** of the reply or deadline (Section 19(1)),
   then second appeal to the **Madhya Pradesh State Information Commission** within 90 days (Section 19(3)).

## Getting usable data back

* Ask for information **"in electronic form (Excel/CSV) by email or on CD/pen drive"**. Section 7(9) allows the
  PIO to refuse a form that would disproportionately divert resources, so also accept certified photocopies.
* Ask for one financial year or a short period at first. Very broad requests are often refused.
* When the reply arrives, type it into the matching file in [`/templates`](../../templates). Those columns load
  directly with `python -m janhisab import-purchases ... --source RTI` or `import-mplads`.

## Safety and privacy

* The applicant's **name and address go on the application** and to the department. RTI users have faced
  harassment. Volunteers should decide for themselves whether to file, and several people can each file a similar application in their own name (some Information Commissions do not accept one application from a group). Ask for business names and amounts, not personal details: since the DPDP Act 2023 amended RTI section 8(1)(j), information officers may refuse personal information.
* **Do not publish personal data from replies:** beneficiaries' names, phone numbers, Aadhaar/PAN of individuals,
  bank details. Vendors' business names and amounts paid from public money are fine.
* Keep the original reply (scan it). Every published figure must be traceable to a document.

## Track your RTIs

Log each application in [`/templates/rti_log.csv`](../../templates/rti_log.csv) (date filed, office, subject,
due date, status) so follow-ups and appeals are not missed.
