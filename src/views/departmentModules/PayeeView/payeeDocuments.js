import AccountBalanceOutlinedIcon from '@material-ui/icons/AccountBalanceOutlined';
import PaymentOutlinedIcon from '@material-ui/icons/PaymentOutlined';

export const KINDS = { id_card: 'สำเนาบัตรประชาชน', bank_book: 'หน้าสมุดบัญชี' };
export const DOCUMENT_COLUMNS = [
  {
    kind: 'id_card', label: 'บัตรปชช.', title: KINDS.id_card, Icon: PaymentOutlinedIcon
  },
  {
    kind: 'bank_book', label: 'สมุดบัญชี', title: KINDS.bank_book, Icon: AccountBalanceOutlinedIcon
  }
];
