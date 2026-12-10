import AssessmentOutlinedIcon from '@material-ui/icons/AssessmentOutlined';
import BusinessOutlinedIcon from '@material-ui/icons/BusinessOutlined';
import CreateOutlinedIcon from '@material-ui/icons/CreateOutlined';
import DescriptionOutlinedIcon from '@material-ui/icons/DescriptionOutlined';
import DirectionsCarOutlinedIcon from '@material-ui/icons/DirectionsCarOutlined';
import DriveEtaOutlinedIcon from '@material-ui/icons/DriveEtaOutlined';
import PeopleAltOutlinedIcon from '@material-ui/icons/PeopleAltOutlined';
import RateReviewOutlinedIcon from '@material-ui/icons/RateReviewOutlined';
import TuneOutlinedIcon from '@material-ui/icons/TuneOutlined';

const sharedModuleSections = [
  {
    id: 'master-data',
    title: 'MASTER DATA',
    items: [
      {
        id: 'employee-information',
        title: 'ข้อมูลพนักงานบริษัท',
        path: '/app/master-data/employees',
        icon: PeopleAltOutlinedIcon
      },
      {
        id: 'driver-information',
        title: 'ข้อมูลพนักงานขับรถ',
        path: '/app/master-data/drivers',
        icon: DriveEtaOutlinedIcon
      },
      {
        id: 'vehicle-information',
        title: 'ข้อมูลยานพาหนะ',
        path: '/app/master-data/vehicles',
        icon: DirectionsCarOutlinedIcon
      },
      {
        id: 'customer-information',
        title: 'ข้อมูลลูกค้า',
        path: '/app/master-data/customers',
        icon: BusinessOutlinedIcon
      }
    ]
  },
  {
    id: 'document-services',
    title: 'DOCUMENT SERVICES',
    items: [
      {
        id: 'document-center',
        title: 'ศูนย์รับ–ส่งเอกสาร',
        path: '/app/document-services/center',
        icon: DescriptionOutlinedIcon
      },
      {
        id: 'e-signature',
        title: 'ลงนามเอกสาร',
        path: '/app/document-services/e-signature',
        icon: CreateOutlinedIcon
      }
    ]
  },
  {
    id: 'kpi-management',
    title: 'KPI MANAGEMENT',
    items: [
      {
        id: 'my-kpi',
        title: 'ผลการประเมินของฉัน',
        path: '/app/kpi/my',
        icon: AssessmentOutlinedIcon
      },
      {
        id: 'kpi-evaluation',
        title: 'ประเมิน KPI',
        path: '/app/kpi/evaluation',
        icon: RateReviewOutlinedIcon
      },
      {
        id: 'kpi-criteria',
        title: 'จัดการหัวข้อประเมิน',
        path: '/app/kpi/criteria',
        icon: TuneOutlinedIcon
      }
    ]
  }
];

export const sharedModuleItems = sharedModuleSections.reduce((items, section) => {
  const sectionItems = section.items.map((item) => ({
    ...item,
    sectionId: section.id,
    sectionTitle: section.title
  }));
  return items.concat(sectionItems);
}, []);

export default sharedModuleSections;
