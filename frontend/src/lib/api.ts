import AsyncStorage from "@react-native-async-storage/async-storage";

export const API = `${process.env.EXPO_PUBLIC_BACKEND_URL}/api`;

export async function setToken(token: string) {
  await AsyncStorage.setItem("token", token);
}

export async function getToken() {
  return AsyncStorage.getItem("token");
}

export async function clearToken() {
  await AsyncStorage.removeItem("token");
}

type Opts = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: any;
  auth?: boolean;
};

async function request<T = any>(path: string, opts: Opts = {}): Promise<{ data: T }> {
  const { method = "GET", body, auth = true } = opts;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (auth) {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data: any = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const error: any = new Error("Request failed");
    error.response = { data, status: res.status };
    throw error;
  }
  return { data };
}

export const api = {
  get: <T = any>(path: string) => request<T>(path, { method: "GET" }),
  post: <T = any>(path: string, body?: any) => request<T>(path, { method: "POST", body }),
  patch: <T = any>(path: string, body?: any) => request<T>(path, { method: "PATCH", body }),
  put: <T = any>(path: string, body?: any) => request<T>(path, { method: "PUT", body }),
  delete: <T = any>(path: string) => request<T>(path, { method: "DELETE" }),
};
