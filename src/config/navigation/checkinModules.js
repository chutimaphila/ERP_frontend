import HowToRegOutlinedIcon from '@material-ui/icons/HowToRegOutlined';

// Employee check-in: open to every role holding checkin.use (gated in resolveVisibleMenus).
const checkinModuleSections = [
  {
    id: 'checkin',
    title: 'เช็คชื่อ',
    items: [
      {
        id: 'employee-checkin',
        title: 'เช็คชื่อพนักงาน',
        path: '/app/checkin',
        icon: HowToRegOutlinedIcon
      }
    ]
  }
];

export default checkinModuleSections;
