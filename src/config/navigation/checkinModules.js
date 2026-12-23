import HowToRegOutlinedIcon from '@material-ui/icons/HowToRegOutlined';

// Employee check-in: Admin, AdminHR and AdminIT hold checkin.use (gated in resolveVisibleMenus).
const checkinModuleSections = [
  {
    id: 'checkin',
    title: 'CHECK-IN',
    items: [
      {
        id: 'employee-checkin',
        title: 'เช็คชื่อเข้าร่วมกิจกรรม',
        path: '/app/checkin',
        icon: HowToRegOutlinedIcon
      }
    ]
  }
];

export default checkinModuleSections;
