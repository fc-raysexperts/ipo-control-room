// What Gemini is asked for. A "recipe" is a short list of numbers (facts) and table rows (records) that can
// appear in one kind of document. Gemini may only answer with ids from this file, so the code always knows
// where each answer belongs. To ask for more, add an id here; nothing else needs to change.

export const UNITS = ['INR', 'INR_hundred', 'INR_thousand', 'INR_lakh', 'INR_million', 'INR_crore', 'shares', 'percent', 'count', 'other'];

export const DOC_TYPES = [
  'audited_financials', 'financial_other', 'tax_return', 'valuation_report', 'loan_agreement', 'sanction_letter',
  'loan_other', 'charge_document', 'bank_statement', 'noc', 'guarantee', 'board_resolution', 'shareholder_resolution',
  'minutes', 'share_allotment', 'share_transfer', 'shareholding_pattern', 'moa_aoa', 'roc_form', 'incorporation',
  'licence_registration', 'tax_registration', 'court_order', 'legal_notice', 'pleading_or_reply', 'arbitration',
  'tax_notice_or_order', 'contract_customer', 'contract_supplier', 'property_deed', 'lease', 'insurance_policy',
  'certificate', 'kyc_identity', 'resume_profile', 'declaration', 'correspondence', 'ledger_or_accounts',
  'presentation', 'photo', 'other',
];

// Topics for free-text notes. They follow the twelve groups of the data-room checklist and the DRHP chapters,
// so the dashboard can file each note under the chapter it belongs to.
export const NOTE_TOPICS = [
  'corporate_history', 'capital_and_shareholding', 'shareholder_rights', 'promoters_management', 'group_and_related_parties',
  'business_operations', 'customers_and_contracts', 'projects_and_capacity', 'financial_position', 'accounting_and_audit',
  'borrowings_and_security', 'guarantees_and_charges', 'litigation_and_disputes', 'tax_matters', 'approvals_and_compliance',
  'property_and_assets', 'insurance', 'risk_or_red_flag', 'governance_and_policies', 'issue_related', 'other',
];

// kind: money = amount in rupees (converted to Rs crore by the code); pershare = rupees per share;
//       percent = 0-100; count = whole number (shares, employees); quantity = any other number (unit "other", e.g. MW)
export const METRICS = {
  revenue_from_operations: { kind: 'money', d: 'Revenue from operations (turnover) for the period' },
  other_income: { kind: 'money', d: 'Other income for the period' },
  total_income: { kind: 'money', d: 'Total income for the period' },
  total_expenses: { kind: 'money', d: 'Total expenses for the period' },
  ebitda: { kind: 'money', d: 'EBITDA, only if the document prints it' },
  depreciation_amortisation: { kind: 'money', d: 'Depreciation and amortisation for the period' },
  finance_costs: { kind: 'money', d: 'Finance costs / interest expense for the period' },
  profit_before_tax: { kind: 'money', d: 'Profit before tax for the period' },
  tax_expense: { kind: 'money', d: 'Total tax expense for the period' },
  profit_after_tax: { kind: 'money', d: 'Profit after tax for the period' },
  eps_basic: { kind: 'pershare', d: 'Basic earnings per share (rupees)' },
  eps_diluted: { kind: 'pershare', d: 'Diluted earnings per share (rupees)' },
  net_worth: { kind: 'money', d: "Net worth / total shareholders' equity at the date" },
  share_capital: { kind: 'money', d: 'Equity share capital at the date' },
  reserves_and_surplus: { kind: 'money', d: 'Reserves and surplus at the date' },
  total_borrowings: { kind: 'money', d: 'Total borrowings (current + non-current) at the date' },
  trade_payables: { kind: 'money', d: 'Trade payables at the date' },
  trade_receivables: { kind: 'money', d: 'Trade receivables at the date' },
  cash_and_bank_balances: { kind: 'money', d: 'Cash and bank balances at the date' },
  inventories: { kind: 'money', d: 'Inventories at the date' },
  total_assets: { kind: 'money', d: 'Total assets at the date' },
  fixed_assets_net: { kind: 'money', d: 'Net block of property, plant and equipment at the date' },
  contingent_liabilities_total: { kind: 'money', d: 'Total contingent liabilities at the date' },
  bank_guarantees_outstanding: { kind: 'money', d: 'Bank guarantees outstanding at the date' },
  employee_count: { kind: 'count', d: 'Number of employees' },
  cost_of_materials_consumed: { kind: 'money', d: 'Cost of materials consumed / cost of goods and services for the period' },
  employee_benefit_expense: { kind: 'money', d: 'Employee benefit expense for the period' },
  other_expenses: { kind: 'money', d: 'Other expenses for the period' },
  current_assets: { kind: 'money', d: 'Total current assets at the date' },
  current_liabilities: { kind: 'money', d: 'Total current liabilities at the date' },
  long_term_borrowings: { kind: 'money', d: 'Non-current borrowings at the date' },
  short_term_borrowings: { kind: 'money', d: 'Current borrowings at the date' },
  capital_work_in_progress: { kind: 'money', d: 'Capital work-in-progress at the date' },
  cash_flow_operations: { kind: 'money', d: 'Net cash from (used in) operating activities for the period' },
  cash_flow_investing: { kind: 'money', d: 'Net cash from (used in) investing activities for the period' },
  cash_flow_financing: { kind: 'money', d: 'Net cash from (used in) financing activities for the period' },
  order_book_value: { kind: 'money', d: 'Value of the order book / unexecuted orders at the date' },
  installed_capacity_mw: { kind: 'quantity', d: 'Installed or operating capacity in megawatts (put the project or park in scope; unit "other")' },
  authorised_share_capital: { kind: 'money', d: 'Authorised share capital at the date' },
  paid_up_share_capital: { kind: 'money', d: 'Issued, subscribed and paid-up share capital at the date' },
  shares_outstanding: { kind: 'count', d: 'Number of equity shares issued and outstanding at the date' },
  face_value_per_share: { kind: 'pershare', d: 'Face value per equity share (rupees)' },
  issue_price_per_share: { kind: 'pershare', d: 'Price per share of an allotment or transfer (rupees)' },
  shares_held: { kind: 'count', d: 'Number of shares held by one holder (put the holder name in scope)' },
  holding_percent: { kind: 'percent', d: 'Percentage held by one holder (put the holder name in scope)' },
  equity_value: { kind: 'money', d: 'Equity value concluded in a valuation' },
  enterprise_value: { kind: 'money', d: 'Enterprise value concluded in a valuation' },
  value_per_share: { kind: 'pershare', d: 'Value per share concluded in a valuation (rupees)' },
  sanctioned_limit: { kind: 'money', d: 'Sanctioned limit of one facility (put lender and facility in scope)' },
  outstanding_amount: { kind: 'money', d: 'Amount outstanding on one facility at the date (put lender and facility in scope)' },
  interest_rate_percent: { kind: 'percent', d: 'Interest rate of one facility, percent per year (put lender and facility in scope)' },
};

const FIN = ['revenue_from_operations', 'other_income', 'total_income', 'total_expenses', 'ebitda', 'depreciation_amortisation',
  'finance_costs', 'profit_before_tax', 'tax_expense', 'profit_after_tax', 'eps_basic', 'eps_diluted', 'net_worth', 'share_capital',
  'reserves_and_surplus', 'total_borrowings', 'trade_payables', 'trade_receivables', 'cash_and_bank_balances', 'inventories',
  'total_assets', 'fixed_assets_net', 'contingent_liabilities_total', 'bank_guarantees_outstanding', 'employee_count',
  'cost_of_materials_consumed', 'employee_benefit_expense', 'other_expenses', 'current_assets', 'current_liabilities',
  'long_term_borrowings', 'short_term_borrowings', 'capital_work_in_progress', 'cash_flow_operations', 'cash_flow_investing',
  'cash_flow_financing'];
const CAP = ['authorised_share_capital', 'paid_up_share_capital', 'shares_outstanding', 'face_value_per_share',
  'issue_price_per_share', 'shares_held', 'holding_percent'];
const VAL = ['equity_value', 'enterprise_value', 'value_per_share'];
const DEBT = ['sanctioned_limit', 'outstanding_amount', 'interest_rate_percent'];

export const RECORD_TYPES = {
  contingent_liability: { d: 'A contingent liability or claim listed in the notes to accounts', attrs: ['forum', 'case_no', 'nature', 'year'] },
  loan_facility: { d: 'A loan or credit facility (term loan, cash credit, overdraft, bank guarantee limit, etc.)', attrs: ['lender', 'borrower', 'facility_type', 'sanctioned_limit', 'interest_rate', 'tenure', 'security', 'repayment', 'purpose', 'sanction_date', 'valid_until'] },
  guarantee: { d: 'A guarantee given or received', attrs: ['guarantor', 'beneficiary', 'for_whom', 'amount', 'valid_until', 'purpose'] },
  charge: { d: 'A charge or security created over assets', attrs: ['charge_holder', 'asset', 'amount', 'creation_date', 'satisfaction_date', 'charge_id'] },
  noc: { d: 'A no-objection certificate from a lender or authority', attrs: ['issued_by', 'issued_to', 'purpose', 'date'] },
  bank_account: { d: 'A bank statement for one account and period (no full account number)', attrs: ['bank', 'account_last4', 'period_from', 'period_to', 'opening_balance', 'closing_balance', 'total_credits', 'total_debits'] },
  allotment: { d: 'An allotment of shares or securities', attrs: ['date', 'number_of_shares', 'price_per_share', 'allottees', 'security_type', 'consideration'] },
  share_transfer: { d: 'A transfer of shares between holders', attrs: ['date', 'from', 'to', 'number_of_shares', 'price_per_share'] },
  resolution: { d: 'A board or shareholder resolution or minutes item', attrs: ['body', 'date', 'subject', 'decision'] },
  shareholding: { d: 'A shareholding pattern or the holding of one holder at a date', attrs: ['as_of', 'holder', 'category', 'shares', 'percent'] },
  director_change: { d: 'Appointment, resignation or change of a director or key manager', attrs: ['person', 'role', 'effective_date', 'change'] },
  incorporation: { d: 'Incorporation, name change, conversion or registered-office change of a company', attrs: ['company', 'cin', 'event', 'date'] },
  litigation: { d: 'A court, tribunal, arbitration or other legal proceeding', attrs: ['forum', 'case_no', 'our_role', 'counterparty', 'nature', 'amount_involved', 'stage', 'next_hearing', 'outcome', 'entity'] },
  tax_proceeding: { d: 'An income tax, GST, TDS or other tax notice, assessment, demand or appeal', attrs: ['authority', 'tax', 'assessment_year', 'section', 'demand_amount', 'stage', 'next_date', 'outcome', 'entity'] },
  legal_notice: { d: 'A legal or regulatory notice, reply or show-cause notice that is not yet a case', attrs: ['from', 'to', 'subject', 'claim_amount', 'response_due', 'entity'] },
  order_or_award: { d: 'An order, judgment or award', attrs: ['forum', 'case_no', 'date', 'operative_part', 'amount', 'in_favour_of'] },
  account_extract: { d: 'A ledger, return, challan or similar accounting paper', attrs: ['kind', 'entity', 'period', 'total_amount', 'counterparty'] },
  approval: { d: 'A licence, registration, certificate or approval', attrs: ['authority', 'number', 'issue_date', 'valid_until', 'entity', 'scope', 'status'] },
  property: { d: 'Land or building owned, leased or rented', attrs: ['location', 'area', 'survey_or_plot_no', 'owner', 'nature', 'term', 'rent_or_price', 'use'] },
  insurance_policy: { d: 'An insurance policy', attrs: ['insurer', 'policy_no', 'cover_type', 'sum_insured', 'premium', 'period_from', 'period_to', 'insured_entity'] },
  contract: { d: 'A customer or supplier contract, work order or purchase order', attrs: ['counterparty', 'role', 'subject', 'value', 'date', 'term', 'payment_terms', 'liquidated_damages', 'warranty'] },
  customer_or_supplier: { d: 'A named customer or supplier with amounts', attrs: ['name', 'role', 'amount', 'period'] },
  award_or_milestone: { d: 'An award, recognition or milestone', attrs: ['title', 'date', 'by'] },
  person_or_entity: { d: 'A director, manager, promoter, promoter-group person or group entity (never ID numbers)', attrs: ['name', 'role', 'relationship', 'appointed_on', 'din', 'cin', 'other_directorships', 'shareholding'] },
  other_record: { d: 'Anything else that clearly matters to an IPO data room', attrs: ['what', 'date', 'amount', 'counterparty'] },
};

export const RECIPES = {
  financials: {
    title: 'Financial statements, tax returns and valuation',
    metrics: [...FIN, ...CAP, ...VAL],
    records: ['contingent_liability', 'loan_facility', 'other_record'],
    guide: 'Report each headline number once per period, company and scope. period is the financial year the statements cover (written as in rule 4, from the dates printed in the document), or a full date YYYY-MM-DD for a balance-sheet date. entity is the company the statements belong to. scope is "standalone" or "consolidated". Prefer the main statements over the notes. Report contingent liabilities and borrowing details as records.',
    notes: 'auditor opinion (clean or qualified), emphasis of matter, CARO remarks, going-concern remarks, related-party transactions in words, changes in accounting policy, contingent liabilities in words, events after the balance-sheet date, covenant or default remarks, segment information in words.',
  },
  debt: {
    title: 'Loans, sanction letters, guarantees, charges and NOCs',
    metrics: DEBT,
    records: ['loan_facility', 'guarantee', 'charge', 'noc', 'bank_account'],
    guide: 'One loan_facility record per facility with every term the document states. Put the lender and facility name in scope for the numeric facts, and the borrowing company in entity. Note penal charges, covenants and deadlines as flags.',
    notes: 'security offered, covenants, events of default, penal or additional interest, prepayment and foreclosure terms, repayment schedule, conditions precedent and subsequent, guarantor obligations, cross-default, restrictions on dividend, borrowing or change of control, validity and renewal conditions.',
  },
  bank_statement: {
    title: 'Bank statement for one account and period',
    metrics: [],
    records: ['bank_account'],
    guide: 'Return ONE bank_account record: bank, last four digits of the account, period, opening and closing balance, total credits and debits if printed. Do not list transactions.',
    notes: 'none, unless the statement itself shows a remark such as an overdraft, a returned cheque or a freeze.',
  },
  corporate: {
    title: 'Capital structure and corporate records',
    metrics: CAP,
    records: ['allotment', 'share_transfer', 'resolution', 'shareholding', 'director_change', 'incorporation', 'guarantee'],
    guide: 'Report allotments, transfers, resolutions, shareholding tables (one shareholding record per holder row) and director changes. period for numeric facts is the full date the figure is as of. entity is the company whose capital or records these are.',
    notes: 'rights attached to each class of security, lock-in, pre-emption, tag-along or drag-along, board-nomination rights, consent matters, conditions on allotment or transfer, borrowing or investment limits approved by shareholders, authority given to directors, approvals still pending.',
  },
  litigation: {
    title: 'Litigation, notices, orders and replies',
    metrics: [],
    records: ['litigation', 'tax_proceeding', 'legal_notice', 'order_or_award'],
    guide: 'Return ONE record for the proceeding or notice this document belongs to (type chosen by what the document is). Fill every attribute the document states: forum, case number, parties, our role, amount, dates, stage, next hearing, outcome. If the document is only a covering page, bank paper or acknowledgement, say so in doc.note.',
    notes: 'what is claimed or alleged, the relief sought, orders passed so far, the present stage, the next date, the amount at stake, any deadline to reply or deposit, and anything the document says about merits or risk.',
  },
  accounts_support: {
    title: 'Ledgers, returns, challans and other accounting papers',
    metrics: [],
    records: ['account_extract'],
    guide: 'Return ONE account_extract record: what kind of paper it is, which entity, which period, the total amount if one is printed, and the main counterparty. Do not copy rows.',
    notes: 'none, unless there is a remark an IPO reader would want, such as a mismatch, penalty, late fee or notice.',
  },
  approvals: {
    title: 'Licences, registrations, certificates and approvals',
    metrics: [],
    records: ['approval', 'incorporation'],
    guide: 'One approval record per licence, registration or certificate: authority, number, issue date, valid-until date, entity, scope. Note expired or soon-to-expire items as flags.',
    notes: 'conditions attached to the approval, renewal requirements, restrictions, the entity and site it covers, and anything expired or about to expire.',
  },
  property: {
    title: 'Land and property documents',
    metrics: [],
    records: ['property'],
    guide: 'One property record per parcel or premises: location, area, survey or plot number, owner, own/lease/rent, term, price or rent.',
    notes: 'title or ownership remarks, encumbrances, lease terms such as lock-in, escalation and renewal, permitted use, restrictions, unpaid dues.',
  },
  insurance: {
    title: 'Insurance policies',
    metrics: [],
    records: ['insurance_policy'],
    guide: 'One insurance_policy record per policy: insurer, policy number, cover type, sum insured, premium, period, insured entity.',
    notes: 'exclusions, deductibles, claims made, assets or risks that are not covered, renewal conditions.',
  },
  business: {
    title: 'Business documents: customers, suppliers, contracts, awards',
    metrics: ['order_book_value', 'installed_capacity_mw'],
    records: ['contract', 'customer_or_supplier', 'award_or_milestone', 'other_record'],
    guide: 'Contracts, work orders and purchase orders as contract records with value, date, term, payment terms, liquidated damages and warranty where stated. Report an order-book or capacity number only when the document prints it.',
    notes: 'scope of work, key commercial terms (payment security, retention, price variation, liquidated damages, warranty, termination), project status, dependence on one customer or supplier, capacity, technology, certifications and awards as the document describes them.',
  },
  people: {
    title: 'Directors, key managers, promoters, promoter group and group companies',
    metrics: ['shares_held', 'holding_percent'],
    records: ['person_or_entity', 'director_change', 'incorporation'],
    guide: 'Names, roles, relationships, appointment dates, directorships and shareholding only. NEVER output PAN, Aadhaar, passport, driving licence, bank account numbers, phone numbers, email addresses or home addresses.',
    notes: 'role and responsibilities, qualifications and experience, other directorships or interests the document states, declarations and disqualification statements. Never IDs, addresses or contact details.',
  },
  general: {
    title: 'Unclassified document',
    metrics: [],
    records: ['other_record', 'contract', 'approval', 'litigation'],
    guide: 'First work out what kind of document this is (doc.type). Report at most a few records that matter to an IPO data room, with every figure and date the document states.',
    notes: 'the main obligations, rights, dates and risks the document states.',
  },
};

export function metricIdsFor(recipe) {
  return recipe.metrics.length ? recipe.metrics : ['unused'];
}

export function buildSchema(recipe) {
  const str = { type: 'string' };
  const nstr = { type: ['string', 'null'] };
  return {
    type: 'object',
    properties: {
      doc: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: DOC_TYPES },
          matches_expected: { type: 'boolean' },
          title: str,
          date: nstr,
          parties: { type: 'array', items: str },
          entity: nstr,
          period_covered: nstr,
          summary: str,
          readable: { type: 'boolean' },
          note: nstr,
        },
        required: ['type', 'matches_expected', 'title', 'date', 'parties', 'entity', 'period_covered', 'summary', 'readable', 'note'],
        additionalProperties: false,
      },
      facts: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            metric: { type: 'string', enum: metricIdsFor(recipe) },
            entity: nstr,
            scope: nstr,
            period: str,
            value: { type: 'number' },
            unit: { type: 'string', enum: UNITS },
            page: { type: 'integer' },
            quote: str,
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          },
          required: ['metric', 'entity', 'scope', 'period', 'value', 'unit', 'page', 'quote', 'confidence'],
          additionalProperties: false,
        },
      },
      records: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: recipe.records },
            title: str,
            parties: { type: 'array', items: str },
            reference: nstr,
            date: nstr,
            status: nstr,
            amount: { type: ['number', 'null'] },
            amount_unit: nstr,
            attrs: {
              type: 'array',
              items: {
                type: 'object',
                properties: { name: str, value: str },
                required: ['name', 'value'],
                additionalProperties: false,
              },
            },
            page: { type: 'integer' },
            quote: str,
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          },
          required: ['type', 'title', 'parties', 'reference', 'date', 'status', 'amount', 'amount_unit', 'attrs', 'page', 'quote', 'confidence'],
          additionalProperties: false,
        },
      },
      notes: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            topic: { type: 'string', enum: NOTE_TOPICS },
            text: str,
            page: { type: 'integer' },
            quote: str,
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          },
          required: ['topic', 'text', 'page', 'quote', 'confidence'],
          additionalProperties: false,
        },
      },
      flags: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: ['deadline', 'red_flag', 'contradiction', 'expired', 'unreadable', 'missing_pages', 'other'] },
            text: str,
            page: { type: ['integer', 'null'] },
            quote: nstr,
          },
          required: ['kind', 'text', 'page', 'quote'],
          additionalProperties: false,
        },
      },
    },
    required: ['doc', 'facts', 'records', 'notes', 'flags'],
    additionalProperties: false,
  };
}
