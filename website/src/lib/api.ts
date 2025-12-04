import { API_CONFIG } from "./config";

const BASE_URL = API_CONFIG.BASE_URL;

// Types based on API responses
export interface ApiUser {
  id: number;
  name: string;
  budget: number;
}

export interface ApiGift {
  id: number;
  uid: number;
  name: string;
  location: string | null;
  link: string | null;
  description: string | null;
  price: number | null;
  taken_by_uid: number | null;
}

export interface ApiExternalGift {
  id: number;
  uid: number;
  recipient: string;
  name: string;
  location: string | null;
  link: string | null;
  image_webp_base64: string | null;
  description: string | null;
  price: number | null;
}

// API Functions

export async function getUsers(): Promise<ApiUser[]> {
  const response = await fetch(`${BASE_URL}/users`);
  if (!response.ok) throw new Error("Failed to fetch users");
  return response.json();
}

export async function createUser(name: string, budget?: number): Promise<{ success: boolean; id: number; name: string; budget: number }> {
  const response = await fetch(`${BASE_URL}/users/new`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, budget: budget ?? 0 }),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.details || "Failed to create user");
  }
  return response.json();
}

export async function updateUserBudget(uid: number, budget: number): Promise<{ success: boolean; id: number; name: string; budget: number }> {
  const response = await fetch(`${BASE_URL}/users/${uid}/budget`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ budget }),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.details || "Failed to update budget");
  }
  return response.json();
}

// Internal Gifts (My Wishes + Pool)
export async function getGifts(): Promise<ApiGift[]> {
  const response = await fetch(`${BASE_URL}/gifts`);
  if (!response.ok) throw new Error("Failed to fetch gifts");
  return response.json();
}

export async function getGiftImage(giftId: number): Promise<{ id: number; image_webp_base64: string }> {
  const response = await fetch(`${BASE_URL}/gifts/${giftId}/image`);
  if (!response.ok) {
    if (response.status === 404) return { id: giftId, image_webp_base64: "" };
    throw new Error("Failed to fetch gift image");
  }
  return response.json();
}

export async function createGift(data: {
  uid: number;
  name: string;
  location?: string;
  link?: string;
  image_webp_base64?: string;
  description?: string;
  price?: number;
}): Promise<{ success: boolean; id: number; name: string }> {
  const response = await fetch(`${BASE_URL}/gifts/new`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.details || "Failed to create gift");
  }
  return response.json();
}

export async function updateGift(giftId: number, data: {
  name?: string;
  location?: string;
  link?: string;
  image_webp_base64?: string;
  description?: string;
  price?: number;
}): Promise<ApiGift> {
  const response = await fetch(`${BASE_URL}/gifts/${giftId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || "Failed to update gift");
  }
  return response.json();
}

export async function deleteGift(giftId: number): Promise<{ success: boolean }> {
  const response = await fetch(`${BASE_URL}/gifts/${giftId}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.details || error.detail || "Failed to delete gift");
  }
  return response.json();
}

// Claim/Unclaim gifts
export async function claimGift(giftId: number, giverUid: number): Promise<{ success: boolean; gift_id: number; giver_uid: number }> {
  const response = await fetch(`${BASE_URL}/gift/gift?gift_id=${giftId}&giver_uid=${giverUid}`);
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.details || error.detail || "Failed to claim gift");
  }
  return response.json();
}

export async function unclaimGift(giftId: number): Promise<{ success: boolean }> {
  const response = await fetch(`${BASE_URL}/gift/gift/${giftId}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.details || error.detail || "Failed to unclaim gift");
  }
  return response.json();
}

// External Gifts (Additional Gifts)
export async function getExternalGifts(): Promise<ApiExternalGift[]> {
  const response = await fetch(`${BASE_URL}/external`);
  if (!response.ok) throw new Error("Failed to fetch external gifts");
  return response.json();
}

export async function createExternalGift(data: {
  uid: number;
  recipient: string;
  name: string;
  location?: string;
  link?: string;
  image_webp_base64?: string;
  description?: string;
  price?: number;
}): Promise<{ success: boolean; external_gift_id: number; name: string }> {
  const response = await fetch(`${BASE_URL}/external/new`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.details || "Failed to create external gift");
  }
  return response.json();
}

export async function updateExternalGift(externalGiftId: number, data: {
  recipient?: string;
  name?: string;
  location?: string;
  link?: string;
  image_webp_base64?: string;
  description?: string;
  price?: number;
}): Promise<ApiExternalGift> {
  const response = await fetch(`${BASE_URL}/external/${externalGiftId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || "Failed to update external gift");
  }
  return response.json();
}

export async function deleteExternalGift(externalGiftId: number): Promise<{ success: boolean }> {
  const response = await fetch(`${BASE_URL}/external/${externalGiftId}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || "Failed to delete external gift");
  }
  return response.json();
}

// Heartbeat
export async function heartbeat(): Promise<{ alive: boolean }> {
  const response = await fetch(`${BASE_URL}/heartbeat`);
  if (!response.ok) throw new Error("API not available");
  return response.json();
}
