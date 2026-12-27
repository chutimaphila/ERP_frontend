import { formatThaiInspectionShortDate } from 'src/views/vehicleInspection/vehicleInspectionDateUtils';

export const LIST_PATH = '/app/account/payment-requests';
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
  submitted: { label: 'รออนุมัติ', color: 'warning' },
  returned: { label: 'ส่งกลับแก้ไข', color: 'error' },
  approved: { label: 'รอบัญชีดำเนินการ', color: 'warning' },
  processing: { label: 'กำลังดำเนินการ', color: 'primary' },
  done: { label: 'เสร็จสิ้น', color: 'success' }
};

export const ACTIONS = {
  submit: 'ส่งคำขอ',
  resubmit: 'แก้ไขและส่งอีกครั้ง',
  return: 'ส่งกลับแก้ไข',
  approve: 'อนุมัติและส่งต่อ',
  start: 'กำลังดำเนินการ',
  complete: 'เสร็จสิ้น',
  edit: 'แก้ไขรายการ'
};

const is = (...statuses) => (row) => statuses.includes(row.status);

/** The list tabs of a department; the first one opens. */
export function tabsFor(department) {
  const mine = { id: 'mine', label: 'คำขอของฉัน', match: (row) => row.mine };
  const assigned = { id: 'assigned', label: 'ฉันรับผิดชอบ', match: (row) => row.assignedToMe && row.status !== 'done' };
  // AdminIT plays every part, so one person can test the whole flow
  if (department === 'AdminIT') {
    return [
      { id: 'waiting', label: 'รออนุมัติ', match: is('submitted') },
      assigned,
      mine,
      { id: 'returned', label: 'ส่งกลับแล้ว', match: is('returned') },
      { id: 'progress', label: 'อยู่ระหว่างดำเนินการ', match: is('approved', 'processing') },
      { id: 'done', label: 'เสร็จสิ้น', match: is('done') }
    ];
  }
  if (department === 'Managing Director') {
    return [
      { id: 'waiting', label: 'รออนุมัติ', match: is('submitted') },
      { id: 'returned', label: 'ส่งกลับแล้ว', match: is('returned') },
      { id: 'approved', label: 'อนุมัติแล้ว', match: is('approved', 'processing', 'done') },
      mine
    ];
  }
  if (department === 'Account') {
    return [
      assigned,
      { id: 'approved', label: 'รอดำเนินการ', match: is('approved') },
      { id: 'processing', label: 'กำลังดำเนินการ', match: is('processing') },
      { id: 'done', label: 'เสร็จสิ้น', match: is('done') },
      { id: 'department', label: 'คำขอของแผนก', match: (row) => row.mine || row.department === department }
    ];
  }
  return [
    { id: 'department', label: 'ทั้งหมดในแผนก', match: () => true },
    mine,
    { id: 'returned', label: 'ต้องแก้ไข', match: is('returned') },
    { id: 'progress', label: 'อยู่ระหว่างดำเนินการ', match: is('submitted', 'approved', 'processing') },
    { id: 'done', label: 'เสร็จสิ้น', match: is('done') }
  ];
}

export const money = (value) => (Number(value) || 0).toLocaleString('en-US', {
  minimumFractionDigits: 2, maximumFractionDigits: 2
});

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
    expenseType: from.expenseType || '',
    expenseTypeOther: from.expenseTypeOther || '',
    payMethod: from.payMethod || 'transfer',
    bankName: from.bankName || '',
    accountName: from.accountName || '',
    accountNumber: from.accountNumber || '',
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
  return '';
}

/** What is still missing before it can be sent: { message, tab } or null */
export function missingPart(form, fileCount) {
  const blank = (value) => !value.trim();
  const missing = [];
  if (blank(form.title)) missing.push('เรื่องที่ขอเบิก');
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
  paid_amount: 'จำนวนเงินที่โอน/จ่าย'
};

function fieldValue(field, value) {
  if (value === null || value === '') return '-';
  if (field === 'expense_type') return EXPENSE_TYPES[value] || value;
  if (field === 'pay_method') return PAY_METHODS[value] || value;
  if (field === 'total' || field === 'paid_amount') return `${money(value)} บาท`;
  return value;
}

const itemText = (item) => (
  `${item.description || '-'} (${typed(item.quantity)} × ${money(item.unitPrice)}${item.remark ? `, หมายเหตุ: ${item.remark}` : ''})`
);

/** One line of the accountant's edit log. */
export function changeText({
  field, line, before, after
}) {
  if (field === 'file') return before === null ? `เพิ่มไฟล์ ${after}` : `ลบไฟล์ ${before}`;
  if (field === 'item') {
    if (before === null) return `เพิ่มรายการที่ ${line}: ${itemText(after)}`;
    if (after === null) return `ลบรายการที่ ${line}: ${itemText(before)}`;
    return `รายการที่ ${line}: ${itemText(before)} → ${itemText(after)}`;
  }
  if (field === 'paid_amount') return `${FIELD_LABELS[field]}: ${fieldValue(field, after)}`;
  return `${FIELD_LABELS[field] || field}: ${fieldValue(field, before)} → ${fieldValue(field, after)}`;
}
