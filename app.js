;(function () {
  const { KNOWN_LOCATIONS, INITIAL_PRODUCTS } = window.FYF_DATA
  const GEO = window.FYF_GEO
  const supabaseClient = window.supabase.createClient(
    window.FYF_SUPABASE_CONFIG.url,
    window.FYF_SUPABASE_CONFIG.publishableKey
  )

  const STORAGE_KEYS = {
    PRODUCTS: 'fyf_products_v2',
    USER: 'fyf_user_v2',
    LOCATION: 'fyf_location_v2',
    ORDERS: 'fyf_orders_v2',
  }

  function loadStored(key, fallback) {
    try {
      const raw = localStorage.getItem(key)
      return raw ? JSON.parse(raw) : fallback
    } catch {
      return fallback
    }
  }

  function saveStored(key, value) {
    try {
      if (value === null || value === undefined) {
        localStorage.removeItem(key)
      } else {
        localStorage.setItem(key, JSON.stringify(value))
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  function inferCategory(product) {
    if (product.category === 'dairy' || product.category === 'produce') {
      return product.category
    }
    const name = (product.name || '').toLowerCase()
    if (
      name.includes('milk') ||
      name.includes('ghee') ||
      name.includes('paneer') ||
      name.includes('curd') ||
      name.includes('dahi') ||
      name.includes('butter') ||
      name.includes('cheese')
    ) {
      return 'dairy'
    }
    return 'produce'
  }

  function loadProducts() {
    const stored = loadStored(STORAGE_KEYS.PRODUCTS, null)
    if (!Array.isArray(stored) || stored.length === 0) {
      return INITIAL_PRODUCTS.map((item) => ({ ...item }))
    }
    const starterById = new Map(INITIAL_PRODUCTS.map((item) => [item.id, item]))
    let changed = false
    const normalized = stored.map((item) => {
      const starter = starterById.get(item.id)
      const category = starter ? starter.category : inferCategory(item)
      const photo = starter ? starter.photo : item.photo
      if (item.category !== category || item.photo !== photo) {
        changed = true
      }
      return {
        ...item,
        category,
        photo,
      }
    })
    const existingIds = new Set(normalized.map((item) => item.id))
    const missingStarters = INITIAL_PRODUCTS.filter(
      (item) => !existingIds.has(item.id)
    )
    const merged = [...normalized, ...missingStarters]
    if (changed || missingStarters.length > 0) {
      saveStored(STORAGE_KEYS.PRODUCTS, merged)
    }
    return merged
  }

  const state = {
    activePage: 'home',
    products: loadProducts(),
    currentUser: null,
    userLocation: loadStored(STORAGE_KEYS.LOCATION, ''),
    userCoords: null,
    orders: [],
    nearbyOnly: false,
    buyerSearch: '',
    buyerCategory: 'all',
    dairySearch: '',
    locationStatus: '',
    locating: false,

    // Farmer draft form
    farmerForm: {
      name: '',
      category: 'produce',
      price: '',
      unit: 'kg',
      quantity: '',
      location: loadStored(STORAGE_KEYS.LOCATION, ''),
      photo: '',
      photoName: '',
      error: '',
      success: '',
    },

    // Modals
    buyModal: null, // { product, quantity, buyerLocation, name, phone, pin, error, confirmedOrder }
    authModal: null, // { title, actionLabel, pendingDraft, name, phone, pin, error }
  }

  function fromDbProduct(row) {
    return {
      id: row.id,
      name: row.name,
      category: row.category,
      price: Number(row.price),
      unit: row.unit,
      quantity: Number(row.quantity),
      location: row.location,
      farmerId: row.farmer_id,
      farmerName: row.farmer_name,
      farmerPhone: row.farmer_phone || '',
      photo: row.photo_url || '',
      isStarter: row.is_starter,
    }
  }

  function fromDbOrder(row) {
    return {
      id: row.id,
      productId: row.product_id,
      productName: row.product_name,
      photo: row.photo_url || '',
      unit: row.unit,
      quantity: Number(row.quantity),
      total: Number(row.total),
      farmerLocation: row.farmer_location,
      buyerLocation: row.buyer_location,
      buyerName: row.buyer_name,
      buyerPhone: row.buyer_phone || '',
    }
  }

  async function refreshProducts() {
    const { data, error } = await supabaseClient
      .from('products')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) throw error
    state.products = (data || []).map(fromDbProduct)
  }

  async function refreshOrders() {
    if (!state.currentUser) {
      state.orders = []
      return
    }
    const { data, error } = await supabaseClient
      .from('orders')
      .select('*')
      .eq('buyer_id', state.currentUser.id)
      .order('created_at', { ascending: false })
    if (error) throw error
    state.orders = (data || []).map(fromDbOrder)
  }

  async function loadSupabaseState() {
    try {
      const { data: { session }, error: sessionError } = await supabaseClient.auth.getSession()
      if (sessionError) throw sessionError
      if (session?.user) {
        const { data: profile, error } = await supabaseClient
          .from('profiles')
          .select('display_name, phone')
          .eq('id', session.user.id)
          .single()
        if (error) throw error
        state.currentUser = {
          id: session.user.id,
          name: profile.display_name,
          phone: profile.phone || session.user.phone || '',
        }
      }
      await refreshProducts()
      await refreshOrders()
      render()
    } catch (error) {
      console.error('Could not load Farm Your Food data from Supabase:', error)
      state.locationStatus = 'Could not load products from Supabase. Please refresh and try again.'
      render()
    }
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag)
    if (attrs) {
      for (const [key, val] of Object.entries(attrs)) {
        if (val === undefined || val === null || val === false) continue
        if (key === 'className') {
          node.className = val
        } else if (key === 'style' && typeof val === 'object') {
          Object.assign(node.style, val)
        } else if (key.startsWith('on') && typeof val === 'function') {
          node.addEventListener(key.slice(2).toLowerCase(), val)
        } else if (key === 'disabled' || key === 'selected' || key === 'checked') {
          node[key] = Boolean(val)
        } else if (key === 'value') {
          node.value = String(val)
        } else {
          node.setAttribute(key, String(val))
        }
      }
    }
    if (children !== undefined && children !== null) {
      const list = Array.isArray(children) ? children : [children]
      for (const child of list) {
        if (child === undefined || child === null || child === false) continue
        if (typeof child === 'string' || typeof child === 'number') {
          node.appendChild(document.createTextNode(String(child)))
        } else {
          node.appendChild(child)
        }
      }
    }
    return node
  }

  function svgIcon(type, size = 16) {
    const ns = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(ns, 'svg')
    svg.setAttribute('width', String(size))
    svg.setAttribute('height', String(size))
    svg.setAttribute('viewBox', '0 0 24 24')
    svg.setAttribute('fill', 'none')
    svg.setAttribute('stroke', 'currentColor')
    svg.setAttribute('stroke-width', '2')
    svg.setAttribute('stroke-linecap', 'round')
    svg.setAttribute('stroke-linejoin', 'round')
    svg.setAttribute('aria-hidden', 'true')

    const addPath = (d) => {
      const p = document.createElementNS(ns, 'path')
      p.setAttribute('d', d)
      svg.appendChild(p)
    }

    if (type === 'leaf') {
      addPath('M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z')
      addPath('M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12')
    } else if (type === 'pin') {
      addPath('M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z')
      const c = document.createElementNS(ns, 'circle')
      c.setAttribute('cx', '12')
      c.setAttribute('cy', '10')
      c.setAttribute('r', '3')
      svg.appendChild(c)
    } else if (type === 'search') {
      const c = document.createElementNS(ns, 'circle')
      c.setAttribute('cx', '11')
      c.setAttribute('cy', '11')
      c.setAttribute('r', '8')
      svg.appendChild(c)
      addPath('m21 21-4.3-4.3')
    } else if (type === 'upload') {
      addPath('M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4')
      const poly = document.createElementNS(ns, 'polyline')
      poly.setAttribute('points', '17 8 12 3 7 8')
      svg.appendChild(poly)
      const line = document.createElementNS(ns, 'line')
      line.setAttribute('x1', '12')
      line.setAttribute('y1', '3')
      line.setAttribute('x2', '12')
      line.setAttribute('y2', '15')
      svg.appendChild(line)
    }
    return svg
  }

  function createDatalist(id) {
    return el(
      'datalist',
      { id },
      KNOWN_LOCATIONS.map((loc) => el('option', { value: loc.name }))
    )
  }

  function resizeImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        const img = new Image()
        img.onload = () => {
          const maxSide = 720
          let { width, height } = img
          if (width > maxSide || height > maxSide) {
            if (width > height) {
              height = Math.round((height * maxSide) / width)
              width = maxSide
            } else {
              width = Math.round((width * maxSide) / height)
              height = maxSide
            }
          }
          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext('2d')
          ctx.drawImage(img, 0, 0, width, height)
          resolve(canvas.toDataURL('image/jpeg', 0.82))
        }
        img.onerror = reject
        img.src = reader.result
      }
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
  }

  function useCurrentLocation(onResolved) {
    if (!navigator.geolocation) {
      state.locationStatus = 'Please type your city or village name.'
      render()
      return
    }
    state.locating = true
    state.locationStatus = ''
    render()

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords
        const nearest = GEO.getNearestKnownLocation(latitude, longitude)
        state.locating = false
        state.userCoords = { lat: latitude, lng: longitude }
        state.userLocation = nearest
        state.farmerForm.location = nearest
        state.locationStatus = `Set near ${nearest}`
        saveStored(STORAGE_KEYS.LOCATION, nearest)
        if (onResolved) onResolved(nearest)
        render()
      },
      () => {
        state.locating = false
        state.locationStatus = 'Could not get GPS. Please select or type your place.'
        render()
      },
      { timeout: 6000 }
    )
  }

  function openBuyModal(product) {
    state.buyModal = {
      product,
      quantity: 1,
      buyerLocation: state.userLocation || '',
      name: state.currentUser ? state.currentUser.name : '',
      phone: state.currentUser ? state.currentUser.phone : '',
      pin: '',
      error: '',
      confirmedOrder: null,
    }
    render()
  }

  async function publishFarmerDraft(draft, user) {
    const newProduct = {
      id: `prod-${crypto.randomUUID()}`,
      name: draft.name,
      category: draft.category || 'produce',
      price: draft.price,
      unit: draft.unit,
      quantity: draft.quantity,
      location: draft.location,
      farmer_id: user.id,
      farmer_name: user.name,
      photo_url: draft.photo,
      is_starter: false,
    }
    const { data, error } = await supabaseClient
      .from('products')
      .insert(newProduct)
      .select('*')
      .single()
    if (error) throw error
    state.products = [fromDbProduct(data), ...state.products]
  }

  function phoneForSupabase(value) {
    const trimmed = value.trim()
    const digits = trimmed.replace(/\D/g, '')
    if (trimmed.startsWith('+')) return `+${digits}`
    if (digits.length === 10) return `+91${digits}`
    if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`
    return ''
  }

  async function saveProductChange(productId, changes) {
    const { error } = await supabaseClient
      .from('products')
      .update(changes)
      .eq('id', productId)
    if (error) throw error
    await refreshProducts()
  }

  async function placeBuyerOrder(modal) {
    const { data, error } = await supabaseClient.rpc('place_order', {
      p_product_id: modal.product.id,
      p_quantity: modal.quantity,
      p_buyer_location: modal.buyerLocation.trim(),
    })
    if (error) throw error
    modal.confirmedOrder = fromDbOrder(data)
    await refreshProducts()
    await refreshOrders()
    render()
  }

  async function signOut() {
    const { error } = await supabaseClient.auth.signOut()
    if (error) {
      state.locationStatus = error.message
      return
    }
    state.currentUser = null
    state.orders = []
    render()
  }

  function renderHeader() {
    const navItems = [
      { id: 'home', label: 'Home' },
      { id: 'dairy', label: 'Dairy Products' },
      { id: 'farmer', label: 'Farmer (Sell Products)' },
      { id: 'buyer', label: 'Buyer (Buy Products)' },
    ]

    return el('header', { className: 'site-header' }, [
      el('div', { className: 'header-inner' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'brand',
            onClick: () => {
              state.activePage = 'home'
              render()
            },
          },
          [
            el('span', { className: 'brand-icon' }, [svgIcon('leaf', 20)]),
            el('span', { className: 'brand-name' }, 'Farm Your Food'),
          ]
        ),
        el(
          'nav',
          { className: 'main-nav', 'aria-label': 'Main navigation' },
          navItems.map((item) =>
            el(
              'button',
              {
                type: 'button',
                className: `nav-btn ${state.activePage === item.id ? 'active' : ''}`,
                onClick: () => {
                  state.activePage = item.id
                  state.farmerForm.success = ''
                  state.farmerForm.error = ''
                  render()
                },
              },
              item.label
            )
          )
        ),
      ]),
    ])
  }

  function renderLocationBar() {
    const hasLoc = Boolean(state.userLocation.trim())
    return el('div', { className: 'location-bar' }, [
      el('div', { className: 'location-controls' }, [
        el('label', { for: 'location-input', className: 'location-label' }, [
          svgIcon('pin', 17),
          el('span', null, 'Your Location:'),
        ]),
        el('input', {
          id: 'location-input',
          type: 'text',
          className: 'input location-input',
          list: 'known-places-list',
          placeholder: 'Type city or town (e.g. Pune)',
          value: state.userLocation,
          onInput: (e) => {
            state.userLocation = e.target.value
            state.userCoords = null
            state.locationStatus = ''
            if (!e.target.value.trim()) state.nearbyOnly = false
            saveStored(STORAGE_KEYS.LOCATION, state.userLocation)
            renderProductsSectionOnly()
          },
        }),
        createDatalist('known-places-list'),
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn-outline',
            disabled: state.locating,
            onClick: () => useCurrentLocation(),
          },
          state.locating ? 'Finding...' : 'Use My Location'
        ),
        hasLoc &&
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-ghost',
              onClick: () => {
                state.userLocation = ''
                state.userCoords = null
                state.nearbyOnly = false
                state.locationStatus = ''
                saveStored(STORAGE_KEYS.LOCATION, '')
                render()
              },
            },
            'Clear'
          ),
        state.locationStatus &&
          el('span', { className: 'help-text' }, state.locationStatus),
      ]),
      el('div', { className: 'filter-pills' }, [
        el(
          'button',
          {
            type: 'button',
            className: `pill-btn ${!state.nearbyOnly ? 'active' : ''}`,
            onClick: () => {
              state.nearbyOnly = false
              render()
            },
          },
          'All Products'
        ),
        el(
          'button',
          {
            id: 'nearby-pill-btn',
            type: 'button',
            className: `pill-btn ${state.nearbyOnly ? 'active' : ''}`,
            disabled: !hasLoc,
            title: !hasLoc ? 'Enter your location first to filter nearby products' : '',
            onClick: () => {
              state.nearbyOnly = true
              render()
            },
          },
          'Nearby Only'
        ),
      ]),
    ])
  }

  function renderProductCard(product, distanceInfo) {
    const outOfStock = product.quantity <= 0
    const isDairy = product.category === 'dairy'
    return el('article', { className: 'product-card' }, [
      el('div', { className: 'product-photo-wrap' }, [
        el('img', {
          src: product.photo,
          alt: product.name,
          className: 'product-photo',
        }),
        distanceInfo &&
          distanceInfo.isNearby &&
          el('span', { className: 'nearby-badge' }, distanceInfo.label),
        isDairy && el('span', { className: 'category-badge dairy-badge' }, 'Dairy'),
      ]),
      el('div', { className: 'product-body' }, [
        el('h3', { className: 'product-name' }, product.name),
        el('div', { className: 'product-price-row' }, [
          el(
            'span',
            { className: 'product-price' },
            `₹${product.price} / ${product.unit}`
          ),
          el(
            'span',
            { className: 'product-stock' },
            outOfStock ? 'Sold out' : `${product.quantity} ${product.unit} left`
          ),
        ]),
        el('div', { className: 'product-location' }, [
          svgIcon('pin', 15),
          el('span', null, product.location),
        ]),
        el('div', { className: 'product-footer' }, [
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-primary buy-btn',
              disabled: outOfStock,
              onClick: () => openBuyModal(product),
            },
            outOfStock ? 'Sold Out' : 'Buy'
          ),
        ]),
      ]),
    ])
  }

  function getFilteredProducts(searchText, categoryFilter = 'all') {
    const q = (searchText || '').trim().toLowerCase()
    let list = state.products
      .filter((product) => {
        if (categoryFilter !== 'all' && product.category !== categoryFilter) {
          return false
        }
        if (!q) return true
        return (
          product.name.toLowerCase().includes(q) ||
          product.location.toLowerCase().includes(q) ||
          (product.farmerName || '').toLowerCase().includes(q)
        )
      })
      .map((product) => ({
        product,
        distanceInfo: GEO.getDistanceInfo(
          state.userLocation,
          product.location,
          state.userCoords
        ),
      }))

    if (state.userLocation.trim()) {
      list.sort((a, b) => {
        if (a.distanceInfo.isNearby && !b.distanceInfo.isNearby) return -1
        if (!a.distanceInfo.isNearby && b.distanceInfo.isNearby) return 1
        const dA = a.distanceInfo.distanceKm ?? 99999
        const dB = b.distanceInfo.distanceKm ?? 99999
        return dA - dB
      })
    }

    if (state.nearbyOnly && state.userLocation.trim()) {
      list = list.filter((item) => item.distanceInfo.isNearby)
    }

    return list
  }

  function renderSectionBlock({ title, subtitle, items, variant, actionButton }) {
    return el(
      'div',
      {
        className: `catalog-section ${variant === 'dairy' ? 'dairy-section' : ''}`,
      },
      [
        el('div', { className: 'section-header' }, [
          el('div', null, [
            el('div', { className: 'section-title-row' }, [
              el('h2', { className: 'section-title' }, title),
              el(
                'span',
                {
                  className: `section-count ${variant === 'dairy' ? 'dairy-count' : ''}`,
                },
                `${items.length} ${items.length === 1 ? 'item' : 'items'}`
              ),
            ]),
            subtitle && el('p', { className: 'section-subtitle' }, subtitle),
          ]),
          actionButton || null,
        ]),
        el(
          'div',
          { className: 'product-grid' },
          items.map(({ product, distanceInfo }) =>
            renderProductCard(product, distanceInfo)
          )
        ),
      ]
    )
  }

  function renderGridContainer(searchText, categoryFilter = 'all', splitSections = true) {
    const list = getFilteredProducts(searchText, categoryFilter)
    if (list.length === 0) {
      return el('div', { className: 'empty-state', id: 'products-region' }, [
        el(
          'p',
          null,
          state.userLocation.trim()
            ? `No matching nearby products found for "${state.userLocation}".`
            : 'No matching products found.'
        ),
        el('p', { style: { marginTop: '8px' } }, [
          el(
            'button',
            {
              type: 'button',
              className: 'link-btn',
              onClick: () => {
                state.nearbyOnly = false
                state.buyerSearch = ''
                state.dairySearch = ''
                state.buyerCategory = 'all'
                render()
              },
            },
            'Show all products'
          ),
        ]),
      ])
    }

    if (!splitSections || categoryFilter !== 'all') {
      return el(
        'div',
        { className: 'product-grid', id: 'products-region' },
        list.map(({ product, distanceInfo }) =>
          renderProductCard(product, distanceInfo)
        )
      )
    }

    const produceItems = list.filter((item) => item.product.category !== 'dairy')
    const dairyItems = list.filter((item) => item.product.category === 'dairy')

    return el('div', { id: 'products-region', className: 'catalog-sections' }, [
      produceItems.length > 0 &&
        renderSectionBlock({
          title: 'Fresh Farm Produce',
          subtitle: 'Vegetables, fruits, grains, and honey straight from local farms.',
          items: produceItems,
          variant: 'produce',
        }),
      dairyItems.length > 0 &&
        renderSectionBlock({
          title: 'Dairy Products',
          subtitle: 'Fresh cow & buffalo milk, paneer, desi ghee, curd, and white butter.',
          items: dairyItems,
          variant: 'dairy',
          actionButton:
            state.activePage !== 'dairy'
              ? el(
                  'button',
                  {
                    type: 'button',
                    className: 'btn btn-outline dairy-open-btn',
                    onClick: () => {
                      state.activePage = 'dairy'
                      window.scrollTo({ top: 0, behavior: 'smooth' })
                      render()
                    },
                  },
                  'Open Dairy Section →'
                )
              : null,
        }),
    ])
  }

  // Re-render only the product grid + filter pills while typing so input focus stays intact
  function renderProductsSectionOnly() {
    const existing = document.getElementById('products-region')
    if (!existing || !existing.parentNode) return

    let next
    if (state.activePage === 'dairy') {
      next = renderGridContainer(state.dairySearch, 'dairy', false)
    } else if (state.activePage === 'buyer') {
      next = renderGridContainer(state.buyerSearch, state.buyerCategory, true)
    } else {
      next = renderGridContainer('', 'all', true)
    }
    existing.parentNode.replaceChild(next, existing)

    const nearbyBtn = document.getElementById('nearby-pill-btn')
    if (nearbyBtn) {
      nearbyBtn.disabled = !state.userLocation.trim()
    }
  }

  function renderHomePage() {
    return el('section', null, [
      el('div', { className: 'page-intro' }, [
        el('div', null, [
          el('h1', { className: 'page-title' }, 'Fresh Food From Farmers'),
          el(
            'p',
            { className: 'page-subtitle' },
            'Browse farm produce and fresh dairy products directly from local farmers.'
          ),
        ]),
      ]),
      renderLocationBar(),
      renderGridContainer('', 'all', true),
    ])
  }

  function renderDairyPage() {
    return el('section', null, [
      el('div', { className: 'page-intro' }, [
        el('div', null, [
          el('h1', { className: 'page-title' }, 'Dairy Products'),
          el(
            'p',
            { className: 'page-subtitle' },
            'Fresh cow & buffalo milk, farm paneer, pure desi ghee, curd, and white butter.'
          ),
        ]),
        renderAccountPill(),
      ]),
      renderLocationBar(),
      el('div', { className: 'search-row' }, [
        el('div', { className: 'search-wrap' }, [
          el('span', { className: 'search-icon' }, [svgIcon('search', 16)]),
          el('input', {
            type: 'text',
            className: 'input search-field',
            placeholder: 'Search milk, paneer, ghee, curd, butter...',
            value: state.dairySearch,
            onInput: (e) => {
              state.dairySearch = e.target.value
              renderProductsSectionOnly()
            },
          }),
        ]),
        state.dairySearch &&
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-ghost',
              onClick: () => {
                state.dairySearch = ''
                render()
              },
            },
            'Clear Search'
          ),
      ]),
      renderGridContainer(state.dairySearch, 'dairy', false),
    ])
  }

  function renderAccountPill() {
    if (!state.currentUser) return null
    return el('div', { className: 'account-pill' }, [
      el('span', null, [
        'Signed in: ',
        el('strong', null, state.currentUser.name),
        ` (${state.currentUser.phone})`,
      ]),
      el(
        'button',
        {
          type: 'button',
          className: 'link-btn',
          onClick: signOut,
        },
        'Switch'
      ),
    ])
  }

  function renderFarmerPage() {
    const f = state.farmerForm
    const farmerProducts = state.products.filter((item) => {
      if (item.isStarter) return false
      return Boolean(state.currentUser && item.farmerId === state.currentUser.id)
    })

    const photoBoxContent = f.photo
      ? [
          el('img', {
            src: f.photo,
            alt: 'Selected product',
            className: 'photo-preview',
          }),
          el(
            'span',
            { className: 'help-text' },
            `${f.photoName || 'Photo ready'} — click to change`
          ),
        ]
      : [
          svgIcon('upload', 28),
          el('strong', null, 'Click to upload a product photo'),
          el(
            'span',
            { className: 'help-text' },
            'JPG or PNG from your phone or computer'
          ),
        ]

    const fileInput = el('input', {
      type: 'file',
      accept: 'image/*',
      style: { display: 'none' },
      onChange: async (e) => {
        const file = e.target.files && e.target.files[0]
        if (!file) return
        f.error = ''
        try {
          f.photo = await resizeImageFile(file)
          f.photoName = file.name
          render()
        } catch {
          f.error = 'Could not read that photo. Please try another image.'
          render()
        }
      },
    })

    const unitOptions = ['kg', 'litre', 'dozen', 'bunch', 'jar', 'piece']

    const formEl = el(
      'form',
      {
        className: 'panel',
        onSubmit: async (e) => {
          e.preventDefault()
          f.error = ''
          f.success = ''

          if (!f.photo) {
            f.error = 'Please upload a product photo.'
            render()
            return
          }
          if (!f.name.trim()) {
            f.error = 'Please enter the product name.'
            render()
            return
          }
          const numPrice = Number(f.price)
          if (!numPrice || numPrice <= 0) {
            f.error = 'Please enter a valid price.'
            render()
            return
          }
          const numQty = Number(f.quantity)
          if (!numQty || numQty <= 0) {
            f.error = 'Please enter a valid quantity.'
            render()
            return
          }
          if (!f.location.trim()) {
            f.error = 'Please enter your location.'
            render()
            return
          }

          const draft = {
            name: f.name.trim(),
            category: f.category || 'produce',
            price: numPrice,
            unit: f.unit,
            quantity: numQty,
            location: f.location.trim(),
            photo: f.photo,
          }

          state.userLocation = draft.location
          saveStored(STORAGE_KEYS.LOCATION, draft.location)

          const finishSuccess = () => {
            f.name = ''
            f.category = 'produce'
            f.price = ''
            f.quantity = ''
            f.photo = ''
            f.photoName = ''
            f.success = `"${draft.name}" is now live for buyers!`
            render()
          }

          if (state.currentUser) {
            try {
              await publishFarmerDraft(draft, state.currentUser)
              finishSuccess()
            } catch (error) {
              f.error = error.message || 'Could not save this product.'
              render()
            }
          } else {
            state.authModal = {
              title: 'Enter Mobile Number to Sell',
              actionLabel: 'Sign In & Add Product',
              pendingDraft: draft,
              onDone: finishSuccess,
              name: '',
              phone: '',
              otp: '',
              otpSent: false,
              error: '',
            }
            render()
          }
        },
      },
      [
        el('h2', { className: 'panel-title' }, 'Add a Product to Sell'),
        f.success && el('div', { className: 'success-banner' }, f.success),
        f.error && el('p', { className: 'error-text' }, f.error),

        el('div', { className: 'form-group' }, [
          el('span', { className: 'form-label' }, 'Product Photo'),
          el('label', { className: 'photo-upload-box' }, [
            ...photoBoxContent,
            fileInput,
          ]),
        ]),

        el('div', { className: 'form-group' }, [
          el('label', { for: 'product-name', className: 'form-label' }, 'Product Name'),
          el('input', {
            id: 'product-name',
            type: 'text',
            className: 'input full-width',
            placeholder: 'e.g. Fresh Tomatoes, Cow Milk, Paneer',
            value: f.name,
            onInput: (e) => {
              f.name = e.target.value
            },
          }),
        ]),

        el('div', { className: 'form-group' }, [
          el('label', { for: 'product-category', className: 'form-label' }, 'Category'),
          el(
            'select',
            {
              id: 'product-category',
              className: 'select full-width',
              onChange: (e) => {
                f.category = e.target.value
                render()
              },
            },
            [
              el('option', { value: 'produce', selected: f.category === 'produce' }, 'Farm Produce'),
              el('option', { value: 'dairy', selected: f.category === 'dairy' }, 'Dairy Products'),
            ]
          ),
        ]),

        el('div', { className: 'form-row-2' }, [
          el('div', { className: 'form-group' }, [
            el('label', { for: 'product-price', className: 'form-label' }, 'Price (₹)'),
            el('input', {
              id: 'product-price',
              type: 'number',
              min: '1',
              step: '1',
              className: 'input full-width',
              placeholder: 'e.g. 40',
              value: f.price,
              onInput: (e) => {
                f.price = e.target.value
              },
            }),
          ]),
          el('div', { className: 'form-group' }, [
            el('label', { for: 'product-unit', className: 'form-label' }, 'Sold By'),
            el(
              'select',
              {
                id: 'product-unit',
                className: 'select full-width',
                onChange: (e) => {
                  f.unit = e.target.value
                  render()
                },
              },
              unitOptions.map((u) =>
                el('option', { value: u, selected: f.unit === u }, `per ${u}`)
              )
            ),
          ]),
        ]),

        el('div', { className: 'form-group' }, [
          el(
            'label',
            { for: 'product-qty', className: 'form-label' },
            `Quantity Available (${f.unit})`
          ),
          el('input', {
            id: 'product-qty',
            type: 'number',
            min: '1',
            step: '1',
            className: 'input full-width',
            placeholder: 'e.g. 25',
            value: f.quantity,
            onInput: (e) => {
              f.quantity = e.target.value
            },
          }),
        ]),

        el('div', { className: 'form-group' }, [
          el('label', { for: 'farmer-location', className: 'form-label' }, 'Your Location'),
          el('div', { className: 'inline-action-row' }, [
            el('input', {
              id: 'farmer-location',
              type: 'text',
              className: 'input full-width',
              list: 'farmer-places-list',
              placeholder: 'Village, town, or city (e.g. Pune)',
              value: f.location,
              onInput: (e) => {
                f.location = e.target.value
                const rightInput = document.getElementById('update-farmer-loc')
                if (rightInput) rightInput.value = e.target.value
              },
            }),
            el(
              'button',
              {
                type: 'button',
                className: 'btn btn-outline',
                style: { whiteSpace: 'nowrap' },
                disabled: state.locating,
                onClick: () =>
                  useCurrentLocation((nearest) => {
                    f.location = nearest
                  }),
              },
              state.locating ? 'Finding...' : 'Use My Location'
            ),
          ]),
          createDatalist('farmer-places-list'),
        ]),

        el(
          'button',
          { type: 'submit', className: 'btn btn-primary full-width' },
          'Add Product'
        ),
      ]
    )

    const rightPanel = el('div', { className: 'panel' }, [
      el('h2', { className: 'panel-title' }, 'Your Location & Listed Products'),
      el('div', { className: 'form-group' }, [
        el(
          'label',
          { for: 'update-farmer-loc', className: 'form-label' },
          'Update Your Farm Location'
        ),
        el('div', { className: 'inline-action-row' }, [
          el('input', {
            id: 'update-farmer-loc',
            type: 'text',
            className: 'input full-width',
            list: 'farmer-places-list',
            placeholder: 'Enter new location',
            value: f.location,
            onInput: (e) => {
              f.location = e.target.value
              state.userLocation = e.target.value
              saveStored(STORAGE_KEYS.LOCATION, state.userLocation)
              const leftInput = document.getElementById('farmer-location')
              if (leftInput) leftInput.value = e.target.value
            },
          }),
          farmerProducts.length > 0 &&
            el(
              'button',
              {
                type: 'button',
                className: 'btn btn-outline',
                style: { whiteSpace: 'nowrap' },
                onClick: async () => {
                  const newLoc = f.location.trim()
                  if (!newLoc) return
                  try {
                    const { error } = await supabaseClient
                      .from('products')
                      .update({ location: newLoc })
                      .eq('farmer_id', state.currentUser.id)
                    if (error) throw error
                    await refreshProducts()
                    f.success = `Updated location to ${newLoc} for your products.`
                  } catch (error) {
                    f.error = error.message || 'Could not update your products.'
                  }
                  render()
                },
              },
              'Update All'
            ),
        ]),
        el(
          'p',
          { className: 'help-text' },
          'Buyers near your location will see your products first.'
        ),
      ]),

      farmerProducts.length === 0
        ? el('div', { className: 'empty-state' }, [
            el('p', null, 'You have not added any products yet.'),
            el(
              'p',
              { className: 'help-text' },
              'Fill the form on the left to list your first product.'
            ),
          ])
        : el(
            'div',
            { className: 'simple-list' },
            farmerProducts.map((item) =>
              el('div', { className: 'list-item' }, [
                el('img', {
                  src: item.photo,
                  alt: item.name,
                  className: 'list-thumb',
                }),
                el('div', { className: 'list-item-info' }, [
                  el('div', { className: 'list-item-title' }, item.name),
                  el(
                    'div',
                    { className: 'list-item-meta' },
                    `${item.category === 'dairy' ? 'Dairy' : 'Farm Produce'} · ₹${item.price} / ${item.unit} · ${item.location}`
                  ),
                ]),
                el('div', { className: 'list-item-actions' }, [
                  el('label', { className: 'help-text', for: `qty-${item.id}` }, 'Qty:'),
                  el('input', {
                    id: `qty-${item.id}`,
                    type: 'number',
                    min: '0',
                    className: 'input qty-mini-input',
                    value: item.quantity,
                    onChange: async (e) => {
                      const q = Math.max(0, Number(e.target.value) || 0)
                      try {
                        await saveProductChange(item.id, { quantity: q })
                      } catch (error) {
                        f.error = error.message || 'Could not update quantity.'
                      }
                      render()
                    },
                  }),
                  el(
                    'button',
                    {
                      type: 'button',
                      className: 'btn-danger-sm',
                      onClick: async () => {
                        try {
                          const { error } = await supabaseClient
                            .from('products')
                            .delete()
                            .eq('id', item.id)
                          if (error) throw error
                          state.products = state.products.filter((p) => p.id !== item.id)
                        } catch (error) {
                          f.error = error.message || 'Could not remove this product.'
                        }
                        render()
                      },
                    },
                    'Remove'
                  ),
                ]),
              ])
            )
          ),
    ])

    return el('section', null, [
      el('div', { className: 'page-intro' }, [
        el('div', null, [
          el('h1', { className: 'page-title' }, 'Farmer (Sell Products)'),
          el(
            'p',
            { className: 'page-subtitle' },
            'Add your farm food below so nearby buyers can buy from you.'
          ),
        ]),
        renderAccountPill(),
      ]),
      el('div', { className: 'farmer-layout' }, [formEl, rightPanel]),
    ])
  }

  function renderBuyerPage() {
    const categoryPills = [
      { id: 'all', label: 'All Categories' },
      { id: 'produce', label: 'Farm Produce' },
      { id: 'dairy', label: 'Dairy Products' },
    ]

    return el('section', null, [
      el('div', { className: 'page-intro' }, [
        el('div', null, [
          el('h1', { className: 'page-title' }, 'Buyer (Buy Products)'),
          el(
            'p',
            { className: 'page-subtitle' },
            'Find nearby farm produce and dairy products, check prices, and buy directly.'
          ),
        ]),
        renderAccountPill(),
      ]),
      renderLocationBar(),
      el('div', { className: 'search-row' }, [
        el('div', { className: 'search-wrap' }, [
          el('span', { className: 'search-icon' }, [svgIcon('search', 16)]),
          el('input', {
            type: 'text',
            className: 'input search-field',
            placeholder: 'Search tomatoes, paneer, milk, ghee, or place...',
            value: state.buyerSearch,
            onInput: (e) => {
              state.buyerSearch = e.target.value
              renderProductsSectionOnly()
            },
          }),
        ]),
        el(
          'div',
          { className: 'filter-pills', role: 'group', 'aria-label': 'Product category' },
          categoryPills.map((cat) =>
            el(
              'button',
              {
                type: 'button',
                className: `pill-btn ${state.buyerCategory === cat.id ? 'active' : ''}`,
                onClick: () => {
                  state.buyerCategory = cat.id
                  render()
                },
              },
              cat.label
            )
          )
        ),
        state.buyerSearch &&
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-ghost',
              onClick: () => {
                state.buyerSearch = ''
                render()
              },
            },
            'Clear Search'
          ),
      ]),
      renderGridContainer(state.buyerSearch, state.buyerCategory, true),
      state.orders.length > 0 &&
        el('div', { className: 'panel', style: { marginTop: '32px' } }, [
          el('h2', { className: 'panel-title' }, 'Your Recent Purchases'),
          el(
            'div',
            { className: 'simple-list' },
            state.orders.map((order) =>
              el('div', { className: 'list-item' }, [
                el('img', {
                  src: order.photo,
                  alt: order.productName,
                  className: 'list-thumb',
                }),
                el('div', { className: 'list-item-info' }, [
                  el(
                    'div',
                    { className: 'list-item-title' },
                    `${order.productName} (${order.quantity} ${order.unit})`
                  ),
                  el(
                    'div',
                    { className: 'list-item-meta' },
                    `From ${order.farmerLocation} · Delivered to ${order.buyerLocation}`
                  ),
                ]),
                el(
                  'div',
                  { style: { fontWeight: '700', color: 'var(--green-main)' } },
                  `₹${order.total}`
                ),
              ])
            )
          ),
        ]),
    ])
  }

  function renderBuyModal() {
    const m = state.buyModal
    if (!m) return null
    const product = m.product
    const total = m.quantity * product.price

    const close = () => {
      state.buyModal = null
      render()
    }

    return el(
      'div',
      {
        className: 'modal-backdrop',
        role: 'dialog',
        'aria-modal': 'true',
        onClick: (e) => {
          if (e.target === e.currentTarget) close()
        },
      },
      [
        el('div', { className: 'modal-card' }, [
          el('div', { className: 'modal-header' }, [
            el(
              'h2',
              { className: 'modal-title' },
              m.confirmedOrder ? 'Order Confirmed' : 'Buy Product'
            ),
            el(
              'button',
              {
                type: 'button',
                className: 'close-btn',
                'aria-label': 'Close',
                onClick: close,
              },
              '\u00d7'
            ),
          ]),

          m.confirmedOrder
            ? el('div', null, [
                el(
                  'div',
                  { className: 'success-banner' },
                  `Thank you, ${m.confirmedOrder.buyerName}! Your order has been placed.`
                ),
                el('div', { className: 'modal-product-summary' }, [
                  el('img', {
                    src: product.photo,
                    alt: product.name,
                    className: 'modal-product-img',
                  }),
                  el('div', null, [
                    el('div', { style: { fontWeight: '700' } }, product.name),
                    el(
                      'div',
                      { className: 'help-text' },
                      `Quantity: ${m.confirmedOrder.quantity} ${product.unit}`
                    ),
                    el(
                      'div',
                      {
                        style: {
                          fontWeight: '700',
                          color: 'var(--green-main)',
                          marginTop: '2px',
                        },
                      },
                      `Total: ₹${m.confirmedOrder.total}`
                    ),
                  ]),
                ]),
                el('p', { className: 'help-text', style: { marginBottom: '16px' } }, [
                  'Farmer location: ',
                  el('strong', null, product.location),
                  el('br'),
                  'Your location: ',
                  el('strong', null, m.confirmedOrder.buyerLocation),
                  el('br'),
                  'Mobile: ',
                  el('strong', null, m.confirmedOrder.buyerPhone),
                ]),
                el(
                  'button',
                  {
                    type: 'button',
                    className: 'btn btn-primary full-width',
                    onClick: close,
                  },
                  'Done'
                ),
              ])
            : el(
                'form',
                {
                  onSubmit: async (e) => {
                    e.preventDefault()
                    m.error = ''

                    if (!m.buyerLocation.trim()) {
                      m.error = 'Please enter your location for delivery or pickup.'
                      render()
                      return
                    }

                    const buyerLoc = m.buyerLocation.trim()
                    state.userLocation = buyerLoc
                    saveStored(STORAGE_KEYS.LOCATION, buyerLoc)
                    if (!state.currentUser) {
                      state.authModal = {
                        title: 'Verify Your Mobile Number to Buy',
                        name: m.name || '',
                        phone: m.phone || '',
                        otp: '',
                        otpSent: false,
                        error: '',
                        onDone: () => placeBuyerOrder(m),
                      }
                      render()
                      return
                    }
                    try {
                      await placeBuyerOrder(m)
                    } catch (error) {
                      m.error = error.message || 'Could not place this order.'
                      render()
                    }
                  },
                },
                [
                  el('div', { className: 'modal-product-summary' }, [
                    el('img', {
                      src: product.photo,
                      alt: product.name,
                      className: 'modal-product-img',
                    }),
                    el('div', null, [
                      el('div', { style: { fontWeight: '700' } }, product.name),
                      el(
                        'div',
                        { style: { color: 'var(--green-main)', fontWeight: '700' } },
                        `₹${product.price} / ${product.unit}`
                      ),
                      el(
                        'div',
                        { className: 'product-location', style: { marginTop: '2px' } },
                        [svgIcon('pin', 14), el('span', null, product.location)]
                      ),
                    ]),
                  ]),

                  m.error && el('p', { className: 'error-text' }, m.error),

                  el('div', { className: 'form-group' }, [
                    el(
                      'span',
                      { className: 'form-label' },
                      `Quantity (${product.unit}) — ${product.quantity} available`
                    ),
                    el('div', { className: 'qty-stepper' }, [
                      el(
                        'button',
                        {
                          type: 'button',
                          className: 'qty-step-btn',
                          onClick: () => {
                            m.quantity = Math.max(1, m.quantity - 1)
                            render()
                          },
                        },
                        '-'
                      ),
                      el('span', { className: 'qty-value' }, String(m.quantity)),
                      el(
                        'button',
                        {
                          type: 'button',
                          className: 'qty-step-btn',
                          onClick: () => {
                            m.quantity = Math.min(product.quantity, m.quantity + 1)
                            render()
                          },
                        },
                        '+'
                      ),
                    ]),
                  ]),

                  el('div', { className: 'form-group' }, [
                    el('label', { for: 'buy-location', className: 'form-label' }, 'Your Location'),
                    el('input', {
                      id: 'buy-location',
                      type: 'text',
                      className: 'input full-width',
                      list: 'buy-places-list',
                      placeholder: 'Enter your city, town, or area',
                      value: m.buyerLocation,
                      onInput: (e) => {
                        m.buyerLocation = e.target.value
                      },
                    }),
                    createDatalist('buy-places-list'),
                  ]),

                  !state.currentUser &&
                    el('div', { className: 'auth-box' }, [
                      el(
                        'div',
                        { className: 'auth-box-title' },
                        'Enter Your Mobile Number to Buy'
                      ),
                      el(
                        'div',
                        { className: 'auth-box-note' },
                        'Needed only when placing an order.'
                      ),
                      el('div', { className: 'form-group' }, [
                        el('label', { for: 'buy-name', className: 'form-label' }, 'Your Name'),
                        el('input', {
                          id: 'buy-name',
                          type: 'text',
                          className: 'input full-width',
                          placeholder: 'e.g. Anita',
                          value: m.name,
                          onInput: (e) => {
                            m.name = e.target.value
                          },
                        }),
                      ]),
                      el('p', { className: 'help-text' }, 'You will verify your number with a text message after you confirm the order.'),
                    ]),

                  el('div', { className: 'total-row' }, [
                    el('span', null, 'Total'),
                    el('span', null, `₹${total}`),
                  ]),

                  el('div', { className: 'modal-actions' }, [
                    el(
                      'button',
                      {
                        type: 'button',
                        className: 'btn btn-ghost',
                        style: { flex: '1' },
                        onClick: close,
                      },
                      'Cancel'
                    ),
                    el(
                      'button',
                      {
                        type: 'submit',
                        className: 'btn btn-primary',
                        style: { flex: '2' },
                      },
                      'Confirm Buy'
                    ),
                  ]),
                ]
              ),
        ]),
      ]
    )
  }

  function renderAuthModal() {
    const a = state.authModal
    if (!a) return null

    const close = () => {
      state.authModal = null
      render()
    }

    return el(
      'div',
      {
        className: 'modal-backdrop',
        role: 'dialog',
        'aria-modal': 'true',
        onClick: (e) => {
          if (e.target === e.currentTarget) close()
        },
      },
      [
        el('div', { className: 'modal-card' }, [
          el('div', { className: 'modal-header' }, [
            el('h2', { className: 'modal-title' }, a.title),
            el(
              'button',
              {
                type: 'button',
                className: 'close-btn',
                'aria-label': 'Close',
                onClick: close,
              },
              '\u00d7'
            ),
          ]),
          el(
            'p',
            { className: 'help-text', style: { marginBottom: '14px' } },
            a.otpSent
              ? `Enter the verification code sent to ${a.phone}.`
              : 'We will text a verification code to your mobile number.'
          ),
          a.error && el('p', { className: 'error-text' }, a.error),
          el(
            'form',
            {
              onSubmit: async (e) => {
                e.preventDefault()
                a.error = ''
                try {
                  if (!a.otpSent) {
                    const phone = phoneForSupabase(a.phone)
                    if (!a.name.trim()) throw new Error('Please enter your name.')
                    if (!phone) throw new Error('Enter a valid mobile number, including country code if needed.')
                    a.phone = phone
                    const { error } = await supabaseClient.auth.signInWithOtp({
                      phone,
                      options: { data: { name: a.name.trim() } },
                    })
                    if (error) throw error
                    a.otpSent = true
                    render()
                    return
                  }

                  const { data, error } = await supabaseClient.auth.verifyOtp({
                    phone: a.phone,
                    token: a.otp.trim(),
                    type: 'sms',
                  })
                  if (error) throw error
                  const user = data.user
                  const { data: profile, error: profileError } = await supabaseClient
                    .from('profiles')
                    .select('display_name, phone')
                    .eq('id', user.id)
                    .single()
                  if (profileError) throw profileError
                  if (a.name.trim() && profile.display_name === 'New user') {
                    const { error: updateError } = await supabaseClient
                      .from('profiles')
                      .update({ display_name: a.name.trim() })
                      .eq('id', user.id)
                    if (updateError) throw updateError
                  }
                  state.currentUser = {
                    id: user.id,
                    name: a.name.trim() || profile.display_name,
                    phone: profile.phone || user.phone || a.phone,
                  }
                  const pendingDraft = a.pendingDraft
                  const done = a.onDone
                  if (pendingDraft) await publishFarmerDraft(pendingDraft, state.currentUser)
                  if (done) await done()
                  state.authModal = null
                  await refreshOrders()
                  render()
                } catch (error) {
                  a.error = error.message || 'Phone verification failed. Please try again.'
                  render()
                }
              },
            },
            [
              !a.otpSent && el('div', { className: 'form-group' }, [
                el('label', { for: 'auth-name', className: 'form-label' }, 'Your Name'),
                el('input', {
                  id: 'auth-name',
                  type: 'text',
                  className: 'input full-width',
                  placeholder: 'e.g. Ramesh',
                  value: a.name,
                  onInput: (e) => { a.name = e.target.value },
                }),
              ]),
              !a.otpSent
                ? el('div', { className: 'form-group' }, [
                    el('label', { for: 'auth-phone', className: 'form-label' }, 'Mobile Number'),
                    el('input', {
                      id: 'auth-phone',
                      type: 'tel',
                      className: 'input full-width',
                      placeholder: '+91 98765 43210',
                      value: a.phone,
                      onInput: (e) => { a.phone = e.target.value },
                    }),
                  ])
                : el('div', { className: 'form-group' }, [
                    el('label', { for: 'auth-otp', className: 'form-label' }, 'Verification Code'),
                    el('input', {
                      id: 'auth-otp',
                      type: 'text',
                      inputMode: 'numeric',
                      autoComplete: 'one-time-code',
                      className: 'input full-width',
                      placeholder: '6-digit code',
                      value: a.otp,
                      onInput: (e) => { a.otp = e.target.value },
                    }),
                  ]),
              el('div', { className: 'modal-actions' }, [
                el('button', {
                  type: 'button',
                  className: 'btn btn-ghost',
                  style: { flex: '1' },
                  onClick: close,
                }, 'Cancel'),
                el('button', {
                  type: 'submit',
                  className: 'btn btn-primary',
                  style: { flex: '2' },
                }, a.otpSent ? 'Verify Code' : 'Send Code'),
              ]),
            ]
          ),
        ]),
      ]
    )
  }

  function render() {
    const root = document.getElementById('app')
    root.innerHTML = ''

    let pageContent
    if (state.activePage === 'dairy') {
      pageContent = renderDairyPage()
    } else if (state.activePage === 'farmer') {
      pageContent = renderFarmerPage()
    } else if (state.activePage === 'buyer') {
      pageContent = renderBuyerPage()
    } else {
      pageContent = renderHomePage()
    }

    root.appendChild(renderHeader())
    root.appendChild(el('main', { className: 'main-content' }, [pageContent]))
    root.appendChild(
      el(
        'footer',
        { className: 'site-footer' },
        'Farm Your Food — Simple online marketplace connecting farmers and buyers.'
      )
    )

    const buyModalNode = renderBuyModal()
    if (buyModalNode) root.appendChild(buyModalNode)

    const authModalNode = renderAuthModal()
    if (authModalNode) root.appendChild(authModalNode)
  }

  render()
  loadSupabaseState()
})()
