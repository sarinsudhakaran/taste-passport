export type Diet = 'veg' | 'eggetarian' | 'non-veg' | 'vegan' | 'jain';
export type Spice = 'mild' | 'medium' | 'very spicy';
export type Passport = { id: string; name: string; spice: Spice | ''; diet: Diet | ''; allergies: string[]; cuisines: string[]; budget: number; tags: string[]; savedOffers: string[] };
export type Dish = { id: string; name: string; description: string; ingredients: string[]; allergens: string[]; spice: Spice; diets: Diet[]; price: number; cuisine: string; traits: string[]; eta: number };
export const restaurant = { id: 'demo', name: 'Tandoor Tales', location: 'Indiranagar, Bengaluru', table: '12', ingredientsConfirmed: true };
const all: Diet[] = ['veg','eggetarian','non-veg'];
const vegan: Diet[] = ['veg','eggetarian','non-veg','vegan'];
const jain: Diet[] = ['veg','eggetarian','non-veg','vegan','jain'];
function dish(id: string, name: string, description: string, ingredients: string, allergens: string[], spice: Spice, diets: Diet[], price: number, cuisine: string, traits: string[], eta=18): Dish { return {id,name,description,ingredients: ingredients.split(', '),allergens,spice,diets,price,cuisine,traits,eta}; }
export const menu: Dish[] = [
 dish('d1','Paneer tikka','Charred paneer, mint chutney','paneer, yoghurt, peppers, mint',['dairy'],'medium',all,395,'North Indian',['creamy','house']),
 dish('d2','Butter chicken','Slow-cooked tomato and butter gravy','chicken, tomato, butter, cream',['dairy'],'mild',['non-veg'],495,'North Indian',['creamy']),
 dish('d3','Guntur chilli chicken','Fiery Andhra-style chicken','chicken, chilli, curry leaves',[],'very spicy',['non-veg'],475,'Andhra',['tangy']),
 dish('d4','Dal tadka','Yellow lentils with a fragrant tempering','lentils, cumin, garlic',[],'mild',vegan,295,'North Indian',['light','budget','house']),
 dish('d5','Malabar fish curry','Coastal fish curry with coconut','fish, coconut, tamarind',['fish'],'medium',['non-veg'],525,'Coastal',['tangy']),
 dish('d6','Pav bhaji','Mumbai-style spiced vegetables and buttered rolls','vegetables, butter, wheat',['dairy','gluten'],'medium',all,325,'Mumbai',['budget']),
 dish('d7','Masala dosa','Crisp rice crepe with potato masala','rice, lentils, potato',[],'mild',vegan,285,'South Indian',['light','budget']),
 dish('d8','Chole kulcha','Chickpeas with soft baked bread','chickpeas, wheat, yoghurt',['gluten','dairy'],'medium',all,345,'North Indian',['budget']),
 dish('d9','Mushroom pepper fry','Peppery mushrooms and curry leaves','mushroom, pepper, curry leaves',[],'very spicy',vegan,365,'South Indian',['light']),
 dish('d10','Jain vegetable pulao','Fragrant rice and seasonal vegetables','rice, beans, carrots, spices',[],'mild',jain,335,'North Indian',['light']),
 dish('d11','Egg curry','Boiled eggs in a spiced onion gravy','egg, onion, tomato',['egg'],'medium',['eggetarian','non-veg'],365,'North Indian',['budget']),
 dish('d12','Chicken biryani','Aromatic rice, chicken and fried onion','rice, chicken, yoghurt',['dairy'],'medium',['non-veg'],495,'Hyderabadi',['tangy']),
 dish('d13','Veg biryani','Fragrant basmati with vegetables','rice, vegetables, yoghurt',['dairy'],'medium',all,375,'Hyderabadi',['creamy']),
 dish('d14','Prawn koliwada','Crisp prawns with a chilli marinade','prawns, gram flour, chilli',['shellfish'],'very spicy',['non-veg'],545,'Mumbai',['tangy']),
 dish('d15','Palak paneer','Paneer in a silky spinach sauce','spinach, paneer, cream',['dairy'],'mild',all,385,'North Indian',['creamy']),
 dish('d16','Lemon rice','Tempered rice with lemon and peanuts','rice, lemon, peanuts',['peanut'],'medium',vegan,265,'South Indian',['tangy','budget']),
 dish('d17','Coconut vegetable stew','Gentle coconut broth and vegetables','coconut, vegetables, pepper',[],'mild',vegan,345,'Coastal',['creamy','light']),
 dish('d18','Tandoori chicken','Smoky chicken with yoghurt and spices','chicken, yoghurt, spices',['dairy'],'medium',['non-veg'],465,'North Indian',['light','house']),
 dish('d19','Jain tomato curry','Tomatoes and peppers in a fragrant sauce','tomato, peppers, cumin',[],'medium',jain,315,'North Indian',['tangy','budget']),
 dish('d20','Kaju masala','Cashews in a rich tomato gravy','cashew, tomato, cream',['tree nut','dairy'],'mild',all,425,'North Indian',['creamy'])
];
export const passports: Passport[] = [
 {id:'p1',name:'Aarav',spice:'very spicy',diet:'non-veg',allergies:['peanut'],cuisines:['Andhra','Mumbai'],budget:450,tags:['Big on spice','Coastal flavours','Chicken'],savedOffers:[]},
 {id:'p2',name:'Mira',spice:'mild',diet:'veg',allergies:['dairy','tree nut'],cuisines:['North Indian','South Indian'],budget:400,tags:['Comfort food','Mild spice','Vegetarian'],savedOffers:[]},
 {id:'p3',name:'Kabir',spice:'medium',diet:'vegan',allergies:['gluten','tree nut'],cuisines:['South Indian'],budget:350,tags:['Vegan','No gluten','No nuts'],savedOffers:[]},
 {id:'p4',name:'Zoya',spice:'mild',diet:'non-veg',allergies:['shellfish'],cuisines:['Hyderabadi','Coastal'],budget:500,tags:['Biryani','Mild spice'],savedOffers:[]}
];
export const newPassport = (name='You'): Passport => ({id:crypto.randomUUID(),name,spice:'',diet:'',allergies:[],cuisines:[],budget:0,tags:[],savedOffers:[]});
// What a food app "finds" when a diner fetches their taste after ordering. Email finds nothing, to show the fallback.
export type AppDish = Pick<Dish, 'name' | 'cuisine' | 'allergens' | 'diets'>;
export const appHistory: Record<string, AppDish[]> = {
 Zomato: [
  {name:'Hyderabadi dum biryani',cuisine:'Hyderabadi',allergens:['dairy'],diets:['non-veg']},
  {name:'Masala dosa',cuisine:'South Indian',allergens:[],diets:vegan},
  {name:'Kaju katli',cuisine:'North Indian',allergens:['tree nut','dairy'],diets:all},
  {name:'Chilli garlic noodles',cuisine:'Indo-Chinese',allergens:['gluten'],diets:vegan},
  {name:'Dal makhani',cuisine:'North Indian',allergens:['dairy'],diets:all}
 ],
 Swiggy: [
  {name:'Andhra chilli chicken',cuisine:'Andhra',allergens:[],diets:['non-veg']},
  {name:'Peanut chaat',cuisine:'Mumbai',allergens:['peanut'],diets:vegan},
  {name:'Idli sambar',cuisine:'South Indian',allergens:[],diets:vegan},
  {name:'Veg thali',cuisine:'North Indian',allergens:['dairy','gluten'],diets:all}
 ],
 Email: []
};