export interface Gift {
  id: string;
  name: string;
  description?: string;
  link?: string;
  imageBase64?: string;
  price: number;
  place?: string;
  createdAt: string;
}

export interface RequestedGift {
  id: string;
  whoWants: string;
  name: string;
  description?: string;
  link?: string;
  imageBase64?: string;
  price: number;
  place?: string;
  claimedBy?: string;
  createdAt: string;
}

export interface AdditionalGift {
  id: string;
  recipient: string;
  name: string;
  description?: string;
  link?: string;
  imageBase64?: string;
  price: number;
  place?: string;
  createdAt: string;
}

export interface UserBudget {
  userId: string;
  budget: number;
}
