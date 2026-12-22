-- Jan Hisab data model (DuckDB). Every fact row carries source_url so the
-- site can always link back to the official record it came from.

CREATE TABLE IF NOT EXISTS constituency (
    id          TEXT PRIMARY KEY,      -- MP-AC-001 (Vidhan Sabha) / MP-PC-01 (Lok Sabha)
    kind        TEXT NOT NULL,         -- 'AC' | 'PC'
    state       TEXT NOT NULL,
    number      INTEGER NOT NULL,
    name        TEXT NOT NULL,
    name_hi     TEXT,
    reserved    TEXT,                  -- GEN | SC | ST
    district    TEXT,                  -- AC only
    pc_id       TEXT                   -- AC only: parent Lok Sabha seat
);

-- Money a representative is entitled to / received / spent in a year.
CREATE TABLE IF NOT EXISTS allocation (
    scheme          TEXT NOT NULL,     -- MPLADS | MLALADS
    constituency_id TEXT NOT NULL,
    representative  TEXT,
    financial_year  TEXT NOT NULL,     -- '2024-25', or 'cumulative' for running totals
    entitled        DOUBLE,
    released        DOUBLE,
    spent           DOUBLE,
    as_of           TEXT,              -- date of the download, for running totals
    source_url      TEXT,
    fetched_at      TIMESTAMP DEFAULT current_timestamp,
    PRIMARY KEY (scheme, constituency_id, financial_year)
);

-- Individual works recommended under MPLADS / MLALADS / other schemes.
CREATE TABLE IF NOT EXISTS work (
    id                  TEXT PRIMARY KEY,   -- '<scheme>:<official work id>'
    scheme              TEXT NOT NULL,
    constituency_id     TEXT,
    representative      TEXT,
    tenure              TEXT,               -- e.g. '17th Lok Sabha'
    financial_year      TEXT,
    title               TEXT NOT NULL,
    sector              TEXT,               -- roads, drinking water, education ...
    district            TEXT,
    implementing_agency TEXT,
    estimated_cost      DOUBLE,
    sanctioned_amount   DOUBLE,
    spent_amount        DOUBLE,
    status              TEXT,               -- recommended | sanctioned | in_progress | completed | rejected
    recommended_on      DATE,
    sanctioned_on       DATE,
    completed_on        DATE,
    lat                 DOUBLE,
    lon                 DOUBLE,
    source_url          TEXT,
    fetched_at          TIMESTAMP DEFAULT current_timestamp
);

-- Government purchases / contract awards (GeM, CPPP, mptenders).
CREATE TABLE IF NOT EXISTS purchase (
    id               TEXT PRIMARY KEY,      -- '<source>:<order or tender id>:<line>'
    source           TEXT NOT NULL,         -- GEM | CPPP | MPTENDERS | RTI
    buyer_org        TEXT,
    department       TEXT,
    district         TEXT,
    constituency_id  TEXT,
    item_description TEXT NOT NULL,
    category         TEXT,                  -- filled by categorise step
    quantity         DOUBLE,
    unit             TEXT,
    unit_price       DOUBLE,
    total_value      DOUBLE,
    vendor_name      TEXT,
    vendor_id        TEXT,
    tender_id        TEXT,
    bid_count        INTEGER,
    method           TEXT,                  -- direct | L1 | bid | reverse_auction | tender
    published_on     DATE,
    closing_on       DATE,
    awarded_on       DATE,
    source_url       TEXT,
    fetched_at       TIMESTAMP DEFAULT current_timestamp
);

-- Optional external price references (GeM catalogue, market quotes).
-- Every row must say where the number came from.
CREATE TABLE IF NOT EXISTS price_benchmark (
    category    TEXT NOT NULL,
    unit        TEXT NOT NULL,
    price       DOUBLE NOT NULL,
    as_of       DATE,
    source      TEXT NOT NULL,
    source_url  TEXT
);

-- Output of the anomaly engine. A flag is "this needs an explanation",
-- never "this is fraud".
CREATE TABLE IF NOT EXISTS flag (
    entity_type  TEXT NOT NULL,          -- purchase | work | allocation | vendor
    entity_id    TEXT NOT NULL,
    rule         TEXT NOT NULL,
    severity     TEXT NOT NULL,          -- info | medium | high
    score        DOUBLE,
    explanation  TEXT NOT NULL,
    explanation_hi TEXT,                -- Hindi version, shown when the site is in Hindi
    evidence     JSON,
    created_at   TIMESTAMP DEFAULT current_timestamp,
    PRIMARY KEY (entity_type, entity_id, rule)
);

-- Right of reply from officials / vendors, shown beside the flag.
CREATE TABLE IF NOT EXISTS reply (
    entity_type  TEXT NOT NULL,
    entity_id    TEXT NOT NULL,
    author_role  TEXT,
    body         TEXT NOT NULL,
    document_url TEXT,
    received_at  TIMESTAMP DEFAULT current_timestamp
);

-- Citizen ground checks. Keep personal data to a minimum (DPDP Act 2023).
CREATE TABLE IF NOT EXISTS citizen_report (
    id          TEXT PRIMARY KEY,
    entity_type TEXT NOT NULL,
    entity_id   TEXT NOT NULL,
    verdict     TEXT NOT NULL,           -- exists | incomplete | not_found | other
    note        TEXT,
    photo_url   TEXT,
    lat         DOUBLE,
    lon         DOUBLE,
    moderated   BOOLEAN DEFAULT FALSE,
    created_at  TIMESTAMP DEFAULT current_timestamp
);

-- State totals, e.g. data.gov.in "State/UT-wise funds released and expenditure
-- under MPLADS". Amounts stored in rupees.
CREATE TABLE IF NOT EXISTS state_allocation (
    scheme          TEXT NOT NULL,
    state           TEXT NOT NULL,
    financial_year  TEXT NOT NULL,
    as_of           TEXT,              -- set when the year was still running
    released        DOUBLE,            -- 'Fund Released' or 'Authorization'
    recommended     DOUBLE,
    sanctioned      DOUBLE,
    spent           DOUBLE,
    source_title    TEXT,
    source_url      TEXT,
    fetched_at      TIMESTAMP DEFAULT current_timestamp,
    PRIMARY KEY (scheme, state, financial_year)
);

-- Individual payments against works (eSAKSHI 'Expenditure on Completed and
-- On-going Works'). One work can have several instalments.
CREATE TABLE IF NOT EXISTS payment (
    id              TEXT PRIMARY KEY,      -- '<work id>|<date>|<amount>|<n>'
    scheme          TEXT NOT NULL,
    work_id         TEXT NOT NULL,
    constituency_id TEXT,
    agency          TEXT,                  -- implementing district authority
    paid_on         DATE,
    vendor_name     TEXT,
    amount          DOUBLE,
    status          TEXT,
    source_url      TEXT,
    vendor_id       TEXT,                  -- eSAKSHI's own vendor id (names repeat, ids do not)
    ia              TEXT                   -- agency that carried out the work, e.g. a Janpad Panchayat
);
ALTER TABLE payment ADD COLUMN IF NOT EXISTS vendor_id TEXT;   -- databases made before these existed
ALTER TABLE payment ADD COLUMN IF NOT EXISTS ia TEXT;
