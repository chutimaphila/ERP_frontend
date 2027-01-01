import AccountBalanceOutlinedIcon from '@material-ui/icons/AccountBalanceOutlined';
import AssessmentOutlinedIcon from '@material-ui/icons/AssessmentOutlined';
import AssignmentIndOutlinedIcon from '@material-ui/icons/AssignmentIndOutlined';
import AssignmentTurnedInOutlinedIcon from '@material-ui/icons/AssignmentTurnedInOutlined';
import BookOutlinedIcon from '@material-ui/icons/BookOutlined';
import BuildOutlinedIcon from '@material-ui/icons/BuildOutlined';
import CompareArrowsOutlinedIcon from '@material-ui/icons/CompareArrowsOutlined';
import CreditCardOutlinedIcon from '@material-ui/icons/CreditCardOutlined';
import DashboardOutlinedIcon from '@material-ui/icons/DashboardOutlined';
import DepartureBoardOutlinedIcon from '@material-ui/icons/DepartureBoardOutlined';
import DirectionsBusOutlinedIcon from '@material-ui/icons/DirectionsBusOutlined';
import EventNoteOutlinedIcon from '@material-ui/icons/EventNoteOutlined';
import HistoryOutlinedIcon from '@material-ui/icons/HistoryOutlined';
import LinkOutlinedIcon from '@material-ui/icons/LinkOutlined';
import LocalShippingOutlinedIcon from '@material-ui/icons/LocalShippingOutlined';
import LockOutlinedIcon from '@material-ui/icons/LockOutlined';
import LocalGasStationOutlinedIcon from '@material-ui/icons/LocalGasStationOutlined';
import PeopleOutlineOutlinedIcon from '@material-ui/icons/PeopleOutlineOutlined';
import ReceiptOutlinedIcon from '@material-ui/icons/ReceiptOutlined';
import ReportProblemOutlinedIcon from '@material-ui/icons/ReportProblemOutlined';
import PlaylistAddCheckOutlinedIcon from '@material-ui/icons/PlaylistAddCheckOutlined';
import StarBorderOutlinedIcon from '@material-ui/icons/StarBorderOutlined';
import PaymentRequestBadge, { PaymentApprovalBadge } from 'src/views/paymentRequest/PaymentRequestBadge';

const departmentModuleSections = [
  {
    id: 'account',
    title: 'ACCOUNT',
    items: [
      {
        id: 'payment-request',
        title: 'ใบเบิกเงิน',
        path: '/app/account/payment-requests',
        icon: ReceiptOutlinedIcon,
        info: PaymentRequestBadge
      },
      {
        id: 'payees',
        title: 'ข้อมูลผู้รับเงิน',
        path: '/app/account/payees',
        icon: AccountBalanceOutlinedIcon
      },
      {
        id: 'fuel-cards',
        title: 'จัดการบัตรน้ำมัน',
        path: '/app/account/fuel-cards',
        icon: CreditCardOutlinedIcon
      },
      {
        // the path it had in OPERATION CONTROL: Account's saved links keep working
        id: 'trip-compare',
        title: 'ตารางเทียบจำนวนเที่ยว',
        path: '/app/operation-control/trip-compare',
        icon: CompareArrowsOutlinedIcon
      },
      {
        id: 'spending-summary',
        title: 'ยอดรวมรายจ่าย',
        path: '/app/account/spending',
        icon: AssessmentOutlinedIcon
      }
    ]
  },
  {
    id: 'hr-ga',
    title: 'HR & GA',
    items: [
      {
        id: 'fuel-management',
        title: 'จัดการน้ำมัน',
        path: '/app/hr-ga/fuel',
        icon: LocalGasStationOutlinedIcon
      }
    ]
  },
  {
    id: 'operation-control',
    title: 'OPERATION CONTROL',
    items: [
      {
        id: 'arrange-status',
        title: 'สถานะจัดรถ',
        path: '/app/operation-control/arrange-status',
        icon: DepartureBoardOutlinedIcon
      },
      {
        id: 'booking',
        title: 'ระบบจองรถ',
        path: '/app/operation-control/booking',
        icon: BookOutlinedIcon
      },
      {
        id: 'trip-management',
        title: 'จัดการเที่ยววิ่ง',
        path: '/app/operation-control/trips',
        icon: DirectionsBusOutlinedIcon
      },
      {
        id: 'trip-summary',
        title: 'สรุปเที่ยววิ่ง',
        path: '/app/operation-control/summary',
        icon: AssessmentOutlinedIcon
      },
      {
        id: 'extra-links',
        title: 'ลิงก์รถเสริม',
        path: '/app/operation-control/extra-links',
        icon: LinkOutlinedIcon
      },
      {
        id: 'driver-readiness',
        title: 'เช็คความพร้อมคนขับ',
        path: '/app/operation-control/driver-readiness',
        icon: AssignmentIndOutlinedIcon
      },
      {
        id: 'conduct-score',
        title: 'คะแนนความประพฤติ',
        path: '/app/operation-control/conduct',
        icon: StarBorderOutlinedIcon
      }
    ]
  },
  {
    id: 'maintenance',
    title: 'MAINTENANCE',
    items: [
      {
        id: 'vehicle-inspection',
        title: 'รอบการตรวจรถประจำปี',
        path: '/app/vehicle-inspection',
        icon: EventNoteOutlinedIcon
      },
      {
        id: 'vehicle-inspection-history',
        title: 'ประวัติการตรวจเช็ค',
        path: '/app/vehicle-inspection/history',
        icon: HistoryOutlinedIcon
      },
      {
        id: 'vehicle-inspection-corrections',
        title: 'รายการแก้ไข',
        path: '/app/vehicle-inspection/corrections',
        icon: BuildOutlinedIcon
      },
      {
        id: 'vehicle-inspection-daily-checks',
        title: 'รายงานตรวจรถประจำวัน',
        path: '/app/vehicle-inspection/daily-checks',
        icon: AssignmentTurnedInOutlinedIcon
      },
      {
        id: 'vehicle-inspection-registrations',
        title: 'ลงทะเบียนรถเข้าใหม่',
        path: '/app/vehicle-inspection/registrations',
        icon: LocalShippingOutlinedIcon
      }
    ]
  },
  {
    id: 'safety',
    title: 'SAFETY',
    items: [
      {
        id: 'accident-report',
        title: 'รับแจ้งอุบัติเหตุ',
        path: '/app/safety/accidents',
        icon: ReportProblemOutlinedIcon
      }
    ]
  },
  {
    id: 'managing-director',
    title: 'MANAGING DIRECTOR',
    items: [
      {
        id: 'payment-approval',
        title: 'อนุมัติรายการเบิก',
        path: '/app/managing-director/payment-approvals',
        icon: PlaylistAddCheckOutlinedIcon,
        info: PaymentApprovalBadge
      },
      {
        id: 'executive-dashboards',
        title: 'แดชบอร์ดผู้บริหาร',
        path: '/app/managing-director/dashboard',
        icon: DashboardOutlinedIcon
      },
      {
        id: 'user-management',
        title: 'User Management',
        path: '/app/managing-director/users',
        icon: PeopleOutlineOutlinedIcon
      },
      {
        id: 'op-access',
        title: 'จัดการสิทธิ์พนักงาน',
        path: '/app/managing-director/op-access',
        icon: LockOutlinedIcon
      }
    ]
  }
];

export const departmentModuleItems = departmentModuleSections.reduce((items, section) => {
  const sectionItems = section.items.map((item) => ({
    ...item,
    sectionId: section.id,
    sectionTitle: section.title
  }));
  return items.concat(sectionItems);
}, []);

export default departmentModuleSections;
