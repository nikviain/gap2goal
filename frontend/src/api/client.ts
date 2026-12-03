import axios from "axios";

const api = axios.create({
  baseURL: "https://gap2goal-api.onrender.com/api/v1",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("gap2goal_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;