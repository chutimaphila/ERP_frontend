import axios from 'axios';

// Legacy ERP account routes remain root-relative and separate from the SAFE-OP Backend client.
const instance = axios.create({ withCredentials: true });

export default instance;
