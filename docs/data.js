window.FYF_DATA = {
  KNOWN_LOCATIONS: [
    { name: 'Pune, Maharashtra', lat: 18.5204, lng: 73.8567 },
    { name: 'Nashik, Maharashtra', lat: 19.9975, lng: 73.7898 },
    { name: 'Ratnagiri, Maharashtra', lat: 16.9902, lng: 73.312 },
    { name: 'Bengaluru, Karnataka', lat: 12.9716, lng: 77.5946 },
    { name: 'Mysuru, Karnataka', lat: 12.2958, lng: 76.6394 },
    { name: 'Coorg, Karnataka', lat: 12.3375, lng: 75.8069 },
    { name: 'Anand, Gujarat', lat: 22.5645, lng: 72.9289 },
    { name: 'Karnal, Haryana', lat: 29.6857, lng: 76.9905 },
    { name: 'Hyderabad, Telangana', lat: 17.385, lng: 78.4867 },
    { name: 'Chennai, Tamil Nadu', lat: 13.0827, lng: 80.2707 },
    { name: 'Jaipur, Rajasthan', lat: 26.9124, lng: 75.7873 },
    { name: 'Kochi, Kerala', lat: 9.9312, lng: 76.2673 },
  ],

  INITIAL_PRODUCTS: [
    {
      id: 'prod-tomatoes',
      name: 'Fresh Red Tomatoes',
      category: 'produce',
      price: 40,
      unit: 'kg',
      quantity: 35,
      location: 'Pune, Maharashtra',
      farmerName: 'Ramesh Patil',
      photo: 'images/tomatoes.jpg',
      isStarter: true,
    },
    {
      id: 'prod-potatoes',
      name: 'Farm Fresh Potatoes',
      category: 'produce',
      price: 30,
      unit: 'kg',
      quantity: 50,
      location: 'Nashik, Maharashtra',
      farmerName: 'Suresh Jadhav',
      photo: 'images/potatoes.jpg',
      isStarter: true,
    },
    {
      id: 'prod-spinach',
      name: 'Fresh Green Spinach',
      category: 'produce',
      price: 25,
      unit: 'bunch',
      quantity: 40,
      location: 'Bengaluru, Karnataka',
      farmerName: 'Lakshmi Devi',
      photo: 'images/spinach.jpg',
      isStarter: true,
    },
    {
      id: 'prod-mangoes',
      name: 'Sweet Yellow Mangoes',
      category: 'produce',
      price: 180,
      unit: 'kg',
      quantity: 25,
      location: 'Ratnagiri, Maharashtra',
      farmerName: 'Vijay Sawant',
      photo: 'images/mangoes.jpg',
      isStarter: true,
    },
    {
      id: 'prod-honey',
      name: 'Pure Wild Honey',
      category: 'produce',
      price: 280,
      unit: 'jar',
      quantity: 18,
      location: 'Coorg, Karnataka',
      farmerName: 'Kavitha Bopaiah',
      photo: 'images/honey.jpg',
      isStarter: true,
    },
    {
      id: 'prod-onions',
      name: 'Fresh Red Onions',
      category: 'produce',
      price: 35,
      unit: 'kg',
      quantity: 45,
      location: 'Nashik, Maharashtra',
      farmerName: 'Ganesh Shinde',
      photo: 'images/onions.jpg',
      isStarter: true,
    },
    {
      id: 'prod-carrots',
      name: 'Organic Carrots',
      category: 'produce',
      price: 50,
      unit: 'kg',
      quantity: 30,
      location: 'Mysuru, Karnataka',
      farmerName: 'Meena Gowda',
      photo: 'images/carrots.jpg',
      isStarter: true,
    },
    {
      id: 'prod-rice',
      name: 'Aged Basmati Rice',
      category: 'produce',
      price: 110,
      unit: 'kg',
      quantity: 60,
      location: 'Karnal, Haryana',
      farmerName: 'Harpreet Singh',
      photo: 'images/rice.jpg',
      isStarter: true,
    },
    {
      id: 'prod-bananas',
      name: 'Fresh Farm Bananas',
      category: 'produce',
      price: 55,
      unit: 'dozen',
      quantity: 35,
      location: 'Kochi, Kerala',
      farmerName: 'Joseph Mathew',
      photo: 'images/bananas.jpg',
      isStarter: true,
    },
    {
      id: 'prod-milk',
      name: 'Fresh Cow Milk',
      category: 'dairy',
      price: 65,
      unit: 'litre',
      quantity: 30,
      location: 'Anand, Gujarat',
      farmerName: 'Kiran Patel',
      photo: 'images/milk.jpg',
      isStarter: true,
    },
    {
      id: 'prod-paneer',
      name: 'Fresh Farm Paneer',
      category: 'dairy',
      price: 320,
      unit: 'kg',
      quantity: 15,
      location: 'Karnal, Haryana',
      farmerName: 'Gurpreet Kaur',
      photo: 'images/paneer.jpg',
      isStarter: true,
    },
    {
      id: 'prod-ghee',
      name: 'Pure Desi Ghee',
      category: 'dairy',
      price: 650,
      unit: 'jar',
      quantity: 20,
      location: 'Anand, Gujarat',
      farmerName: 'Kiran Patel',
      photo: 'images/ghee.jpg',
      isStarter: true,
    },
    {
      id: 'prod-curd',
      name: 'Homemade Curd (Dahi)',
      category: 'dairy',
      price: 70,
      unit: 'kg',
      quantity: 25,
      location: 'Pune, Maharashtra',
      farmerName: 'Sunita Deshmukh',
      photo: 'images/curd.jpg',
      isStarter: true,
    },
    {
      id: 'prod-butter',
      name: 'Fresh White Butter',
      category: 'dairy',
      price: 240,
      unit: 'kg',
      quantity: 12,
      location: 'Jaipur, Rajasthan',
      farmerName: 'Mahendra Rathore',
      photo: 'images/butter.jpg',
      isStarter: true,
    },
    {
      id: 'prod-buffalo-milk',
      name: 'Fresh Buffalo Milk',
      category: 'dairy',
      price: 75,
      unit: 'litre',
      quantity: 28,
      location: 'Hyderabad, Telangana',
      farmerName: 'Srinivas Reddy',
      photo: 'images/buffalo-milk.jpg',
      isStarter: true,
    },
  ],
}

window.FYF_GEO = {
  haversineKm(lat1, lng1, lat2, lng2) {
    const toRad = (deg) => (deg * Math.PI) / 180
    const R = 6371
    const dLat = toRad(lat2 - lat1)
    const dLng = toRad(lng2 - lng1)
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2)
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  },

  findCoordinates(locationText) {
    if (!locationText) return null
    const clean = locationText.trim().toLowerCase()
    if (!clean) return null
    const list = window.FYF_DATA.KNOWN_LOCATIONS
    const exact = list.find((loc) => loc.name.toLowerCase() === clean)
    if (exact) return { lat: exact.lat, lng: exact.lng }
    const partial = list.find((loc) => {
      const city = loc.name.split(',')[0].trim().toLowerCase()
      return clean.includes(city) || city.includes(clean)
    })
    return partial ? { lat: partial.lat, lng: partial.lng } : null
  },

  getNearestKnownLocation(lat, lng) {
    const list = window.FYF_DATA.KNOWN_LOCATIONS
    let closest = list[0]
    let minDistance = Infinity
    for (const loc of list) {
      const dist = this.haversineKm(lat, lng, loc.lat, loc.lng)
      if (dist < minDistance) {
        minDistance = dist
        closest = loc
      }
    }
    return closest.name
  },

  getDistanceInfo(buyerLocation, productLocation, buyerCoords) {
    const cleanBuyer = (buyerLocation || '').trim().toLowerCase()
    const cleanProd = (productLocation || '').trim().toLowerCase()

    if (!cleanBuyer && !buyerCoords) {
      return { isNearby: false, distanceKm: null, label: '' }
    }

    const prodCity = cleanProd.split(',')[0].trim()
    if (
      cleanBuyer &&
      (cleanProd.includes(cleanBuyer) || (prodCity && cleanBuyer.includes(prodCity)))
    ) {
      return { isNearby: true, distanceKm: 0, label: 'Nearby' }
    }

    const fromCoords = buyerCoords || this.findCoordinates(buyerLocation)
    const toCoords = this.findCoordinates(productLocation)

    if (fromCoords && toCoords) {
      const km = Math.round(
        this.haversineKm(fromCoords.lat, fromCoords.lng, toCoords.lat, toCoords.lng)
      )
      if (km <= 180) {
        return {
          isNearby: true,
          distanceKm: km,
          label: km <= 10 ? 'Nearby' : `${km} km away`,
        }
      }
      return { isNearby: false, distanceKm: km, label: `${km} km away` }
    }

    return { isNearby: false, distanceKm: null, label: '' }
  },
}
