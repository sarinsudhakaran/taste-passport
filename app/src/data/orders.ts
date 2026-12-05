import type { Order } from '../lib/graph';

// Mock order history for "Save my passport". Restaurant names are made up.
// An id is the order's reference number: three Gmail receipts repeat an app order (same id) and three are new.
const veg = ['veg', 'eggetarian', 'non-veg'];
const vegan = [...veg, 'vegan'];
const meat = ['non-veg'];
const dishes: Record<string, Pick<Order, 'cuisine' | 'restaurant' | 'flavours' | 'allergens' | 'diets'>> = {
  'Chicken Biryani': { cuisine: 'Hyderabadi', restaurant: 'Dum Darbar', flavours: ['Spicy', 'Aromatic'], allergens: ['dairy'], diets: meat },
  'Mirchi Ka Salan': { cuisine: 'Hyderabadi', restaurant: 'Dum Darbar', flavours: ['Spicy', 'Tangy'], allergens: ['peanut'], diets: vegan },
  'Masala Dosa': { cuisine: 'South Indian', restaurant: 'Little Tamarind House', flavours: ['Light'], allergens: [], diets: vegan },
  'Filter Coffee': { cuisine: 'South Indian', restaurant: 'Little Tamarind House', flavours: ['Creamy'], allergens: ['dairy'], diets: veg },
  'Paneer Tikka': { cuisine: 'North Indian', restaurant: 'Copper Leaf Kitchen', flavours: ['Smoky'], allergens: ['dairy'], diets: veg },
  'Chilli Chicken': { cuisine: 'Andhra', restaurant: 'Guntur Junction', flavours: ['Spicy'], allergens: [], diets: meat },
  'Dal Makhani': { cuisine: 'North Indian', restaurant: 'Copper Leaf Kitchen', flavours: ['Creamy'], allergens: ['dairy'], diets: veg },
  'Gongura Mutton': { cuisine: 'Andhra', restaurant: 'Guntur Junction', flavours: ['Spicy', 'Tangy'], allergens: [], diets: meat },
  'Fish Curry': { cuisine: 'Coastal', restaurant: 'The Fictional Mango Room', flavours: ['Tangy', 'Creamy'], allergens: ['fish'], diets: meat },
  'Appam and Stew': { cuisine: 'Coastal', restaurant: 'The Fictional Mango Room', flavours: ['Creamy', 'Light'], allergens: [], diets: vegan },
};
const o = (id: string, source: string, dish: string, hour: number): Order => ({ id, source, dish, hour, ...dishes[dish] });

export const sources = [
  { id: 'Zomato', mark: 'Z', code: 'ZOMATO', desc: 'Orders and ratings', ink: '#F2A07B' },
  { id: 'Swiggy', mark: 'S', code: 'SWIGGY', desc: 'Orders and favourite dishes', ink: '#E3C38B' },
  { id: 'Email', mark: 'E', code: 'EMAIL', desc: 'Food receipts only · Gmail or Outlook', ink: '#7FE0B0' },
];

export const signupOrders: Order[] = [
  o('Z1', 'Zomato', 'Chicken Biryani', 21), o('Z2', 'Zomato', 'Chicken Biryani', 22), o('Z3', 'Zomato', 'Mirchi Ka Salan', 22),
  o('Z4', 'Zomato', 'Masala Dosa', 9), o('Z5', 'Zomato', 'Filter Coffee', 9), o('Z6', 'Zomato', 'Paneer Tikka', 20), o('Z7', 'Zomato', 'Chicken Biryani', 23),
  o('S1', 'Swiggy', 'Chilli Chicken', 22), o('S2', 'Swiggy', 'Masala Dosa', 10), o('S3', 'Swiggy', 'Chilli Chicken', 23),
  o('S4', 'Swiggy', 'Dal Makhani', 20), o('S5', 'Swiggy', 'Chicken Biryani', 21), o('S6', 'Swiggy', 'Gongura Mutton', 13),
  o('Z1', 'Email', 'Chicken Biryani', 21), o('Z4', 'Email', 'Masala Dosa', 9), o('S1', 'Email', 'Chilli Chicken', 22),
  o('G1', 'Email', 'Fish Curry', 20), o('G2', 'Email', 'Appam and Stew', 13), o('G3', 'Email', 'Paneer Tikka', 21),
];
