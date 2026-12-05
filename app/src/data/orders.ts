import type { Order } from '../lib/graph';

// Mock order history for the sign-up journey. Restaurant names are made up.
// An id is the order's reference number: the Gmail receipts G-* repeat three app orders (same id) and add three of their own.
const o = (id: string, source: string, dish: string, cuisine: string, restaurant: string, spice: Order['spice'], hour: number): Order => ({ id, source, dish, cuisine, restaurant, spice, hour });

export const sources = ['Zomato', 'Swiggy', 'Gmail'];

export const signupOrders: Order[] = [
  o('Z1', 'Zomato', 'Chicken biryani', 'Hyderabadi', 'Dum Darbar', 'very spicy', 21),
  o('Z2', 'Zomato', 'Chicken biryani', 'Hyderabadi', 'Dum Darbar', 'very spicy', 22),
  o('Z3', 'Zomato', 'Mirchi ka salan', 'Hyderabadi', 'Dum Darbar', 'very spicy', 22),
  o('Z4', 'Zomato', 'Masala dosa', 'South Indian', 'Little Tamarind House', 'mild', 9),
  o('Z5', 'Zomato', 'Filter coffee', 'South Indian', 'Little Tamarind House', 'mild', 9),
  o('Z6', 'Zomato', 'Paneer tikka', 'North Indian', 'Copper Leaf Kitchen', 'medium', 20),
  o('Z7', 'Zomato', 'Chicken biryani', 'Hyderabadi', 'Dum Darbar', 'very spicy', 23),

  o('S1', 'Swiggy', 'Andhra chilli chicken', 'Andhra', 'Guntur Junction', 'very spicy', 22),
  o('S2', 'Swiggy', 'Masala dosa', 'South Indian', 'Little Tamarind House', 'mild', 10),
  o('S3', 'Swiggy', 'Andhra chilli chicken', 'Andhra', 'Guntur Junction', 'very spicy', 23),
  o('S4', 'Swiggy', 'Dal makhani', 'North Indian', 'Copper Leaf Kitchen', 'mild', 20),
  o('S5', 'Swiggy', 'Chicken biryani', 'Hyderabadi', 'Dum Darbar', 'very spicy', 21),
  o('S6', 'Swiggy', 'Gongura mutton', 'Andhra', 'Guntur Junction', 'very spicy', 13),

  o('Z1', 'Gmail', 'Chicken biryani', 'Hyderabadi', 'Dum Darbar', 'very spicy', 21),
  o('Z4', 'Gmail', 'Masala dosa', 'South Indian', 'Little Tamarind House', 'mild', 9),
  o('S1', 'Gmail', 'Andhra chilli chicken', 'Andhra', 'Guntur Junction', 'very spicy', 22),
  o('G1', 'Gmail', 'Malabar fish curry', 'Coastal', 'The Fictional Mango Room', 'medium', 20),
  o('G2', 'Gmail', 'Appam and stew', 'Coastal', 'The Fictional Mango Room', 'mild', 13),
  o('G3', 'Gmail', 'Paneer tikka', 'North Indian', 'Copper Leaf Kitchen', 'medium', 21),
];
