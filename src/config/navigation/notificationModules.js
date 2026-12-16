import NotificationsActiveOutlinedIcon from '@material-ui/icons/NotificationsActiveOutlined';
import PlanNoticeBadge from 'src/views/vehicleInspection/PlanNoticeBadge';

// Central notifications group: each item is permission-gated in resolveVisibleMenus.
const notificationModuleSections = [
  {
    id: 'notifications',
    title: 'การแจ้งเตือน',
    items: [
      {
        id: 'vehicle-inspection-plan-notice',
        title: 'แผนตรวจรถ',
        path: '/app/notifications/vehicle-inspection-plan',
        icon: NotificationsActiveOutlinedIcon,
        info: PlanNoticeBadge
      }
    ]
  }
];

export default notificationModuleSections;
