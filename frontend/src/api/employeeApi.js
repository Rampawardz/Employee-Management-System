import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

export async function getEmployees(query, signal) {
  const response = await api.get('/employees', {
    params: query.trim() ? { q: query.trim() } : {},
    signal,
  });
  return response.data;
}

export async function createEmployee(employee) {
  const response = await api.post('/employees', employee);
  return response.data;
}

export async function updateEmployee(id, employee) {
  const response = await api.put(`/employees/${id}`, employee);
  return response.data;
}

export async function deleteEmployee(id) {
  await api.delete(`/employees/${id}`);
}
