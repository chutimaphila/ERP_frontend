import { formatThaiInspectionShortDate, getBangkokDateString } from 'src/views/vehicleInspection/vehicleInspectionDateUtils';

export const LIST_PATH = '/app/account/payment-requests';
export const APPROVAL_PATH = '/app/managing-director/payment-approvals';
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

export const EXPENSE_TYPES = {
  vehicle: 'ค่าใช้จ่ายเกี่ยวกับรถ',
  allowance: 'ค่าเบี้ยเลี้ยง',
  salary: 'เงินเดือน',
  bonus: 'เงินพิเศษ',
  internal: 'ค่าใช้จ่ายภายในบริษัท',
  other: 'ค่าใช้จ่ายอื่นๆ'
};

export const PAY_METHODS = { cash: 'เงินสด', transfer: 'โอนเข้าบัญชี' };

export const BANKS = [
  'ธนาคารกรุงเทพ', 'ธนาคารกสิกรไทย', 'ธนาคารกรุงไทย', 'ธนาคารไทยพาณิชย์', 'ธนาคารกรุงศรีอยุธยา',
  'ธนาคารทหารไทยธนชาต', 'ธนาคารออมสิน', 'ธนาคารเพื่อการเกษตรและสหกรณ์การเกษตร', 'ธนาคารอาคารสงเคราะห์',
  'ธนาคารอิสลามแห่งประเทศไทย', 'ธนาคารยูโอบี', 'ธนาคารซีไอเอ็มบี ไทย', 'ธนาคารแลนด์ แอนด์ เฮ้าส์',
  'ธนาคารเกียรตินาคินภัทร', 'ธนาคารทิสโก้', 'ธนาคารไทยเครดิต', 'ธนาคารไอซีบีซี (ไทย)'
];

// color: the Label component's colours; undefined = grey
export const STATUSES = {
  draft: { label: 'ฉบับร่าง' },
  waiting_head: { label: 'รอหัวหน้าแผนกอนุมัติ', color: 'warning' },
  submitted: { label: 'รอบัญชีตรวจสอบ', color: 'warning' },
  reviewed: { label: 'รอ General Manager อนุมัติ', color: 'warning' },
  returned: { label: 'ส่งกลับให้ผู้เบิกแก้ไข', color: 'error' },
  approved: { label: 'รอบัญชีทำจ่าย', color: 'primary' },
  // started before the start button was removed (2026-12-28)
  processing: { label: 'รอบัญชีทำจ่าย', color: 'primary' },
  done: { label: 'ทำรายการสำเร็จ', color: 'success' }
};

export const ACTIONS = {
  submit: 'ส่งคำขอ',
  resubmit: 'แก้ไขและส่งอีกครั้ง',
  head_approve: 'หัวหน้าแผนกอนุมัติ',
  head_return: 'ส่งกลับให้ผู้เบิกแก้ไข',
  review: 'ตรวจสอบแล้ว ส่งอนุมัติ',
  return: 'ส่งกลับให้ผู้เบิกแก้ไข',
  approve: 'อนุมัติและส่งต่อ',
  assign: 'เปลี่ยนผู้รับผิดชอบ',
  start: 'กำลังดำเนินการ',
  complete: 'ทำรายการสำเร็จ',
  edit: 'แก้ไขรายการ'
};

/**
 * The list tabs, the same three for everyone. Each request is in exactly one of them:
 * waiting for this user (the backend decides), still open with someone else, or done.
 */
export const TABS = [
  { id: 'todo', label: 'ต้องดำเนินการ', match: ({ todo }) => todo },
  { id: 'open', label: 'รอผู้อื่นดำเนินการ', match: ({ status, todo }) => status !== 'done' && !todo },
  { id: 'done', label: 'สำเร็จ', match: ({ status }) => status === 'done' }
];

/** Waits for this user's approval: on a Managing Director's own page, not in ใบเบิกเงิน. */
export const isApproval = ({ status, todo }) => todo && ['waiting_head', 'reviewed'].includes(status);

/** What the list and the badge of ใบเบิกเงิน show. */
export const withoutApprovals = ({ viewer, requests }) => (
  viewer.approves ? requests.filter((row) => !isApproval(row)) : requests
);

/** Percent of withholding tax to tick; any other one is typed. */
export const WHT_RATES = ['0', '1', '3', '5'];
/** wht = { other: typed by the accountant, text }. -> the percent; NaN = not a valid one */
export function whtRateOf({ other, text }) {
  const rate = text.trim();
  return /^\d{1,2}(\.\d{1,2})?$/.test(rate) && (!other || Number(rate) > 0) ? Number(rate) : NaN;
}
/** What is left to pay after withholding; same rounding as the backend: half satang up. */
export function netOf(total, rate) {
  const satang = Math.round(total * 100);
  return (satang - Math.floor((satang * Math.round(rate * 100) + 5000) / 10000)) / 100;
}

export const money = (value) => (Number(value) || 0).toLocaleString('en-US', {
  minimumFractionDigits: 2, maximumFractionDigits: 2
});

/** Who signs a request, as printed on it. */
export const SIGNERS = { owner: 'ผู้เบิกเงิน', reviewer: 'ผู้ตรวจสอบ (แผนกบัญชี)', approver: 'ผู้อนุมัติ' };
/** action that needs a signature => whose */
export const SIGNED_AS = { submit: 'owner', review: 'reviewer', approve: 'approver' };

/** "2026-12-27 09:05:00" (Bangkok time from the backend) */
export const dateTimeText = (value) => (
  value ? `${formatThaiInspectionShortDate(value.slice(0, 10))} ${value.slice(11, 16)}` : '-'
);
export const dateText = (value) => (value ? formatThaiInspectionShortDate(value.slice(0, 10)) : '-');

const plain = (value) => String(value || '').replace(/[,\s]/g, '');
const hundredths = (value) => Math.round(Number(plain(value)) * 100) || 0;

/** Same rounding as the backend: half satang up. */
export const lineAmount = (item) => (
  Math.floor((hundredths(item.quantity) * hundredths(item.unitPrice) + 50) / 100) / 100
);
export const totalOf = (items) => (
  items.reduce((sum, item) => sum + Math.round(lineAmount(item) * 100), 0) / 100
);

export const ALL = 'ALL';
export const NO_FILTERS = {
  query: '', department: ALL, from: '', to: ''
};

/** The list's search box and filters; the dates are those of วันที่ยื่นเบิก, both ends included. */
export function matchesFilters(request, {
  query, department, from, to
}) {
  const submitted = (request.submittedAt || '').slice(0, 10);
  const text = [
    request.requestNo, request.title, request.ownerName, request.department,
    request.accountantName, request.pvNo, request.total
  ].join(' ').toLowerCase();
  return text.includes(query.trim().toLowerCase().replace(/(\d),(?=\d)/g, '$1'))
    && (department === ALL || request.department === department)
    && (!from || submitted >= from)
    && (!to || (submitted !== '' && submitted <= to));
}

let lastKey = 0;
/** key: React needs a stable one while lines are added and removed; never sent. */
export function newItem(values = {}) {
  lastKey += 1;
  return {
    key: lastKey, description: '', quantity: '1', unitPrice: '', remark: '', ...values
  };
}

// "45000.00" -> "45000", so an unchanged number reads as typed
const typed = (value) => String(value).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');

export function formOf(request) {
  const from = request || {};
  return {
    title: from.title || '',
    dueDate: from.dueDate || '',
    expenseType: from.expenseType || '',
    expenseTypeOther: from.expenseTypeOther || '',
    payMethod: from.payMethod || 'transfer',
    bankName: from.bankName || '',
    accountName: from.accountName || '',
    accountNumber: from.accountNumber || '',
    branchCode: from.branchCode || '',
    items: from.items && from.items.length
      ? from.items.map((item) => newItem({
        description: item.description || '',
        quantity: typed(item.quantity),
        unitPrice: typed(item.unitPrice),
        remark: item.remark || ''
      }))
      : [newItem()]
  };
}

export function bodyOf(form) {
  return {
    ...form,
    expenseType: form.expenseType || null,
    items: form.items.map((item) => ({
      description: item.description,
      quantity: plain(item.quantity),
      unitPrice: plain(item.unitPrice),
      remark: item.remark
    }))
  };
}

/** Optional, so blank is fine. */
export const isBranchCode = (value) => /^\d{0,10}$/.test(value.trim());
export const BRANCH_CODE_PROBLEM = 'รหัสสาขาต้องเป็นตัวเลขไม่เกิน 10 หลัก';

/** Wrong even for a draft: the backend would refuse it. '' = fine */
export function formatProblem(form) {
  const badNumber = form.items.some((item) => (
    !/^(\d{1,6}(\.\d{1,2})?)?$/.test(plain(item.quantity))
    || !/^(\d{1,8}(\.\d{1,2})?)?$/.test(plain(item.unitPrice))
  ));
  if (badNumber) return 'จำนวนและราคาต่อหน่วยต้องเป็นตัวเลข ทศนิยมไม่เกิน 2 ตำแหน่ง';
  const account = form.accountNumber.replace(/[\s-]/g, '');
  if (form.payMethod === 'transfer' && account && !/^\d{6,20}$/.test(account)) {
    return 'เลขบัญชีต้องเป็นตัวเลข 6-20 หลัก';
  }
  if (form.payMethod === 'transfer' && !isBranchCode(form.branchCode)) return BRANCH_CODE_PROBLEM;
  return '';
}

/** What is still missing before it can be sent: { message, tab } or null. */
export function missingPart(form, fileCount) {
  const blank = (value) => !value.trim();
  const missing = [];
  if (blank(form.title)) missing.push('เรื่องที่ขอเบิก');
  if (!form.dueDate) missing.push('วันที่ต้องทำจ่าย');
  if (!form.expenseType) missing.push('ประเภทค่าใช้จ่าย');
  if (form.expenseType === 'other' && blank(form.expenseTypeOther)) missing.push('ระบุค่าใช้จ่ายอื่นๆ');
  if (form.payMethod === 'transfer') {
    if (blank(form.bankName)) missing.push('ธนาคาร');
    if (blank(form.accountName)) missing.push('ชื่อเจ้าของบัญชี');
    if (blank(form.accountNumber)) missing.push('เลขบัญชี');
  }
  if (!form.items.length
    || form.items.some((item) => blank(item.description) || lineAmount(item) <= 0)) {
    missing.push('รายละเอียดและจำนวนเงินของทุกรายการ');
  }
  if (missing.length) return { tab: 'form', message: `กรอกให้ครบก่อน: ${missing.join(', ')}` };
  if (form.dueDate < getBangkokDateString()) {
    return { tab: 'form', message: 'วันที่ต้องทำจ่ายต้องเป็นวันนี้หรือหลังจากนี้' };
  }
  if (fileCount < 1) return { tab: 'files', message: 'แนบไฟล์อย่างน้อย 1 ไฟล์ก่อนส่งคำขอ' };
  return null;
}

/** The amount the accountant typed, as the backend takes it; '' = not a valid amount above 0 */
export function paidAmountOf(value) {
  const amount = plain(value);
  return /^\d{1,9}(\.\d{1,2})?$/.test(amount) && Number(amount) > 0 ? amount : '';
}

/** Splits picked files into the ones the backend takes and a message about the rest. */
export function checkFiles(files) {
  const good = files.filter((file) => (
    FILE_TYPES.includes(file.type) && file.size > 0 && file.size <= MAX_FILE_BYTES
  ));
  return {
    good,
    problem: good.length < files.length ? 'รับเฉพาะไฟล์ PDF, JPG หรือ PNG ไม่เกิน 10 MB ไฟล์อื่นไม่ถูกเพิ่ม' : ''
  };
}

const FIELD_LABELS = {
  title: 'เรื่องที่ขอเบิก',
  expense_type: 'ประเภทค่าใช้จ่าย',
  expense_type_other: 'รายละเอียดค่าใช้จ่ายอื่นๆ',
  pay_method: 'รูปแบบการรับเงิน',
  bank_name: 'ธนาคาร',
  account_name: 'ชื่อเจ้าของบัญชี',
  account_number: 'เลขบัญชี',
  total: 'ยอดรวม',
  paid_amount: 'จำนวนเงินที่โอน/จ่าย',
  wht_rate: 'หัก ณ ที่จ่าย',
  wht_amount: 'ยอดที่หัก',
  pv_no: 'เลข PV',
  accountant: 'ผู้รับผิดชอบ'
};

function fieldValue(field, value) {
  if (value === null || value === '') return '-';
  if (field === 'expense_type') return EXPENSE_TYPES[value] || value;
  if (field === 'pay_method') return PAY_METHODS[value] || value;
  if (field === 'wht_rate') return `${value}%`;
  if (['total', 'paid_amount', 'wht_amount'].includes(field)) return `${money(value)} บาท`;
  return value;
}

const itemText = (item) => (
  `${item.description || '-'} (${typed(item.quantity)} × ${money(item.unitPrice)}${item.remark ? `, หมายเหตุ: ${item.remark}` : ''})`
);

/** One changed field in the log. */
export function changeText({
  field, line, before, after
}) {
  if (field === 'file') return before === null ? `เพิ่มไฟล์ ${after}` : `ลบไฟล์ ${before}`;
  if (field === 'item') {
    if (before === null) return `เพิ่มรายการที่ ${line}: ${itemText(after)}`;
    if (after === null) return `ลบรายการที่ ${line}: ${itemText(before)}`;
    return `รายการที่ ${line}: ${itemText(before)} → ${itemText(after)}`;
  }
  if (['paid_amount', 'wht_rate', 'wht_amount', 'pv_no'].includes(field)) return `${FIELD_LABELS[field]}: ${fieldValue(field, after)}`;
  return `${FIELD_LABELS[field] || field}: ${fieldValue(field, before)} → ${fieldValue(field, after)}`;
}
