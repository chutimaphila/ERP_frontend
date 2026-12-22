import NotificationsActiveOutlinedIcon from '@material-ui/icons/NotificationsActiveOutlined';
import NotificationsNoneOutlinedIcon from '@material-ui/icons/NotificationsNoneOutlined';
import LocalShippingOutlinedIcon from '@material-ui/icons/LocalShippingOutlined';
import BuildOutlinedIcon from '@material-ui/icons/BuildOutlined';
import PlanNoticeBadge, { CorrectionNoticeBadge, RegistrationNoticeBadge } from 'src/views/vehicleInspection/PlanNoticeBadge';

// Notification center: the overview is open to every signed-in role; each inbox is
// permission-gated in resolveVisibleMenus.
const notificationModuleSections = [
  {
    id: 'notifications',
    title: 'NOTIFICATIONS',
    items: [
      {
        id: 'notification-center',
        title: 'การแจ้งเตือนของฉัน',
        path: '/app/notifications',
        icon: NotificationsNoneOutlinedIcon
      },
      {
        id: 'vehicle-inspection-plan-notice',
        title: 'แผนตรวจรถ',
        path: '/app/notifications/vehicle-inspection-plan',
        icon: NotificationsActiveOutlinedIcon,
        info: PlanNoticeBadge
      },
      {
        id: 'vehicle-correction-notice',
        title: 'รายการแก้ไขรถ',
        path: '/app/notifications/vehicle-corrections',
        icon: BuildOutlinedIcon,
        info: CorrectionNoticeBadge
      },
      {
        id: 'vehicle-registration-notice',
        title: 'รถร่วมใหม่รอบันทึก',
        path: '/app/notifications/vehicle-registrations',
        icon: LocalShippingOutlinedIcon,
        info: RegistrationNoticeBadge
      }
    ]
  }
];

export default notificationModuleSections;
