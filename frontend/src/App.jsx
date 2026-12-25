import { useEffect, useRef, useState } from 'react';
import './App.css';
const API_URL = 'https://foodapp-backend-3hd3.onrender.com';
const money = value => '₹' + Number(value || 0).toLocaleString('en-IN', {
  minimumFractionDigits: 2, maximumFractionDigits: 2
});
const steps = ['Pending', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered'];
const categories = [
  { name: 'All dishes', words: [] },
  { name: 'Mandi', words: ['mandi'] },
  { name: 'Chicken', words: ['chicken', 'broast', 'faham', 'tandoor', 'barbecue'] },
  { name: 'Kabsa', words: ['kabsa'] },
  { name: 'Fish', words: ['fish'] },
];
function getCart() {
  try {
    const saved = JSON.parse(localStorage.getItem('foodCart') || '[]');
    if (!Array.isArray(saved)) return [];
    const merged = new Map();
    saved.forEach(item => {
      if (!item || item.id == null) return;
      const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
      const old = merged.get(item.id);
      merged.set(item.id, { ...item, quantity: (old?.quantity || 0) + quantity });
    });
    return [...merged.values()];
  } catch { return []; }
}
function FoodImage({ item, className = '' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [item?.image_url]);
  return item?.image_url && !failed
    ? <img className={className} src={item.image_url} alt={item.name} onError={() => setFailed(true)} />
    : <div className={'image-placeholder ' + className} aria-label={item?.name || 'Food'}>🍽</div>;
}
function App() {
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All dishes');
  const [page, setPage] = useState('home');
  const [cart, setCart] = useState(getCart);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [username, setUsername] = useState(() => localStorage.getItem('foodUsername') || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState(() => localStorage.getItem('foodToken') || '');
  const session = useRef(token);
  const refreshRequest = useRef(null);
  const [isRegister, setIsRegister] = useState(false);
  const [authMessage, setAuthMessage] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [myOrders, setMyOrders] = useState([]);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [addressLabel, setAddressLabel] = useState("Home");
  const [saveAddress, setSaveAddress] = useState(false);
  const [ordersBusy, setOrdersBusy] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [placing, setPlacing] = useState(false);
  const [notice, setNotice] = useState('');
  const [afterLogin, setAfterLogin] = useState('home');
  const searchRef = useRef(null);
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  const total = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  const allFoods = restaurants.flatMap(r => r.items || []);
  const heroFood = allFoods.find(i => /mandi/i.test(i.name) && i.image_url) || allFoods.find(i => i.image_url);
  const query = search.trim().toLowerCase();
  const categoryWords = categories.find(c => c.name === category)?.words || [];
  const visibleRestaurants = restaurants.map(r => ({
    ...r,
    items: (r.items || []).filter(i =>
      (i.name.toLowerCase().includes(query) || r.name.toLowerCase().includes(query)) &&
      (!categoryWords.length || categoryWords.some(w => i.name.toLowerCase().includes(w))))
  })).filter(r => r.items.length);

  useEffect(() => {
    localStorage.setItem('foodCart', JSON.stringify(cart));
  }, [cart]);
  useEffect(() => {
    if (token) localStorage.setItem('foodToken', token);
    else localStorage.removeItem('foodToken');
  }, [token]);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_URL}/api/restaurants/`, { signal: controller.signal })
      .then(res => { if (!res.ok) throw Error('Menu unavailable'); return res.json(); })
      .then(data => { setRestaurants(Array.isArray(data) ? data : data.results || []); setLoading(false); })
      .catch(err => { if (err.name !== 'AbortError') { setError('Unable to load the menu. Check that Django is running.'); setLoading(false); } });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  function go(next) {
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function logout(message = 'You have been logged out.') {
    session.current = '';
    sessionStorage.removeItem("foodRefreshToken");
    setToken('');
    localStorage.removeItem('foodToken');
    localStorage.removeItem('foodUsername');
    setUsername(''); setPassword(''); setEmail('');
    setMyOrders([]); setOrderError(''); setOrdersBusy(false);
    setCustomerName(''); setPhone(''); setAddress('');
    setIsRegister(false); setAuthMessage(message);
    setAfterLogin('home');
    go('account');
  }
  function addToCart(item) {
    setCart(old => old.some(i => i.id === item.id)
      ? old.map(i => i.id === item.id ? { ...item, quantity: i.quantity + 1 } : i)
      : [...old, { ...item, quantity: 1 }]);
    setNotice(item.name + ' added to cart');
  }
  function decreaseQuantity(id) {
    setCart(old => old.map(i => i.id === id ? { ...i, quantity: i.quantity - 1 } : i)
      .filter(i => i.quantity > 0));
  }
  function removeFromCart(id) { setCart(old => old.filter(i => i.id !== id)); }
async function reorder(order) {
  try {
const res = await fetch(`${API_URL}/api/fooditems/`);
    if (!res.ok) throw new Error();

    const data = await res.json();
    const menu = Array.isArray(data) ? data : data.results;

    let added = 0;

    for (const item of order.items) {
      const food = menu.find(
        f => String(f.id) === String(item.id)
      );

      if (food) {
        for (let i = 0; i < item.quantity; i++) {
          addToCart(food);
          added++;
        }
      }
    }

    if (added > 0) {
      setNotice('Items added to your cart!');
      go('cart');
    } else {
      setNotice('Items are no longer available.');
    }
  } catch {
    setNotice('Unable to reorder. Try again.');
  }
}
  async function handleAuth(e) {
    e.preventDefault();
    setAuthBusy(true); setAuthMessage('');
    try {
      const response = await fetch(API_URL + (isRegister ? '/api/register/' : '/api/login/'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isRegister ? { username: username.trim(), email, password } : { username: username.trim(), password })
      });
      const result = await response.json();
      if (!response.ok) {
        setAuthMessage(result.detail || Object.values(result).flat().join(' '));
        return;
      }
      if (isRegister) {
        setAuthMessage('Account created! Please sign in.'); setIsRegister(false);
      } else {
        if (!result.access) throw Error('Missing access token');
        session.current = result.access;
        sessionStorage.setItem("foodRefreshToken", result.refresh);
        setToken(result.access);
        localStorage.setItem('foodUsername', username.trim());
        setNotice('Welcome, ' + username.trim() + '!');
        go(afterLogin);
      }
      setPassword('');
    } catch { setAuthMessage('Unable to sign in or register. Please check your connection.'); }
    finally { setAuthBusy(false); }
  }
  function refreshAccessToken() {
  const currentToken = session.current;

  if (!currentToken) return Promise.resolve(null);

  if (refreshRequest.current?.token === currentToken) {
    return refreshRequest.current.promise;
  }

  const promise = requestNewAccessToken().finally(() => {
    if (refreshRequest.current?.promise === promise) {
      refreshRequest.current = null;
    }
  });

  refreshRequest.current = {
    token: currentToken,
    promise
  };

  return promise;
}
  async function requestNewAccessToken() {
  const refresh = sessionStorage.getItem("foodRefreshToken");
  const activeToken = session.current;

  if (!refresh || !activeToken) return null;

  try {
    const res = await fetch(`${API_URL}/api/token/refresh/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ refresh })
    });

    const data = await res.json();

    if (session.current !== activeToken) return null;

    if (res.ok && data.access) {
      session.current = data.access;
      setToken(data.access);

      if (data.refresh) {
        sessionStorage.setItem(
          "foodRefreshToken", data.refresh
        );
      }

      return data.access;
    }

    if (res.status === 401 || res.status === 400) {
      logout("Session expired. Please sign in again.");
    }

    return null;
  } catch {
    return null;
  }
}
useEffect(() => {
  if (!token) return;

  let refreshing = false;

  async function checkToken() {
    if (refreshing || session.current !== token) return;

    try {
      const payload = JSON.parse(
        atob(token.split('.')[1]
          .replace(/-/g, '+')
          .replace(/_/g, '/'))
      );

      const expiry = payload.exp * 1000;
      const remaining = expiry - Date.now();

      if (remaining < 60000) {
        refreshing = true;
        await refreshAccessToken();
      }
    } catch {
      console.error("Token refresh failed");
    } finally {
      refreshing = false;
    }
  }

  const initial = setTimeout(checkToken, 0);
  const interval = setInterval(checkToken, 10000);

  return () => {
    clearTimeout(initial);
    clearInterval(interval);
  };
}, [token]);
async function fetchSavedAddresses() {
  const activeToken = session.current;
  if (!activeToken) return;

  try {
    const res = await fetch(`${API_URL}/api/addresses/`, {
      headers: {
        Authorization: 'Bearer ' + activeToken
      }
    });
if (session.current !== activeToken) return;

if (res.status === 401) {
  logout("Your session expired. Please sign in again.");
  return;
}
    if (res.ok) {
      const data = await res.json();

      if (session.current === activeToken) {
        setSavedAddresses(
          Array.isArray(data) ? data : data.results || []
        );
      }
    }
  } catch {
    console.error("Unable to load saved addresses");
  }
}
async function updateSavedAddress(id) {
  const activeToken = session.current;
  if (!activeToken) return;

  if (!customerName.trim() || !phone.trim() || !address.trim()) {
    alert("Please fill all delivery details.");
    return;
  }

  try {
    const res = await fetch(`${API_URL}/api/addresses/${id}/`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + activeToken
      },
      body: JSON.stringify({
        customer_name: customerName,
        phone: phone,
        address: address
      })
    });

    if (session.current !== activeToken) return;

    if (res.ok) {
      fetchSavedAddresses();
      setNotice("Address updated successfully!");
    } else {
      alert("Unable to update address.");
    }
  } catch {
    alert("Unable to connect to server.");
  }
}
async function deleteSavedAddress(id) {
  const activeToken = session.current;
  if (!activeToken) return;

  if (!window.confirm("Delete this address?")) return;

  try {
    const res = await fetch(`${API_URL}/api/addresses/${id}/`, {
      method: "DELETE",
      headers: {
        Authorization: "Bearer " + activeToken
      }
    });

    if (session.current !== activeToken) return;
if (res.status === 401) {
  logout("Your session expired. Please sign in again.");
  return;
}
    if (res.ok) {
      fetchSavedAddresses();
      setNotice("Address deleted successfully!");
    } else {
      alert("Unable to delete address.");
    }
  } catch {
    alert("Unable to connect to server.");
  }
}
async function saveNewAddress() {
  const activeToken = session.current;
  if (!activeToken) return;

  try {
    const res = await fetch(`${API_URL}/api/addresses/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + activeToken
      },
      body: JSON.stringify({
        label: addressLabel,
        customer_name: customerName,
        phone: phone,
        address: address
      })
    });

    if (session.current !== activeToken) return;
if (res.status === 401) {
  logout("Your session expired. Please sign in again.");
  return;
}
    if (res.ok) {
      fetchSavedAddresses();
      setSaveAddress(false);
      setNotice("Address saved successfully!");
    } else {
      alert("Unable to save address.");
    }
  } catch {
    alert("Unable to connect to server.");
  }
}
useEffect(() => {
  setSavedAddresses([]);

  if (token && page === 'cart') {
    fetchSavedAddresses();
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [page, token]);
  async function fetchMyOrders(activeToken = session.current) {

    if (!activeToken) return;
    setOrdersBusy(true); setOrderError('');
    try {
      const res = await fetch(`${API_URL}/api/my-orders/`, { headers: { Authorization: 'Bearer ' + activeToken } });
      if (session.current !== activeToken) return;
      if (res.status === 401) {
  const newToken = await refreshAccessToken();

  if (newToken) return;

  if (session.current === activeToken) {
    setOrderError("Unable to renew session. Please sign in again.");
  }

  return;
}
      if (!res.ok) throw Error('Orders unavailable');
      const data = await res.json();
      if (session.current === activeToken) setMyOrders(Array.isArray(data) ? data : data.results || []);
    } catch {
      if (session.current === activeToken) setOrderError('Unable to load orders. Please try again.');
    } finally {
      if (session.current === activeToken) setOrdersBusy(false);
    }
  }
  useEffect(() => {
  if (page !== 'orders' || !token) return;

  fetchMyOrders(token);

  const interval = setInterval(() => {
    fetchMyOrders(token);
  }, 10000);

  return () => clearInterval(interval);

  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [page, token]);
  
    async function cancelOrder(orderId) {
  if (!window.confirm("Cancel this order?")) return;

  try {
    const res = await fetch(
      `${API_URL}/api/orders/${orderId}/cancel/`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + session.current
        }
      }
    );

    if (res.ok) {
      alert("Order cancelled successfully!");
      fetchMyOrders();
    } else {
      alert("Unable to cancel this order.");
    }
  } catch {
    alert("Unable to connect to server.");
  }
}
function openOrders() {
    if (!token) { setAfterLogin('orders'); go('account'); return; }
    if (page === 'orders') fetchMyOrders();
    else go('orders');
  }
  async function placeOrder(e) {
    e.preventDefault(); setCheckoutError('');
    if (!token) { setAfterLogin('cart'); go('account'); return; }
    if (!cart.length || !customerName.trim() || !phone.trim() || !address.trim()) {
      setCheckoutError('Please fill in all delivery details and add a food item.'); return;
    }
    if (placing) return;
    const activeToken = token;
    setPlacing(true);
    try {
      const res = await fetch(`${API_URL}/api/orders/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + activeToken },
        body: JSON.stringify({
          customer_name: customerName.trim(), phone: phone.trim(), address: address.trim(),
          items: cart, total: total.toFixed(2)
        })
      });
      if (session.current !== activeToken) return;
      if (res.status === 401) {
  const newToken = await refreshAccessToken();

  if (newToken) {
    setCheckoutError(
      "Session renewed. Please click Place Order again."
    );
  } else if (session.current === activeToken) {
    setCheckoutError(
      "Session expired. Please sign in again."
    );
  }

  return;
}
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setCheckoutError(data.detail || 'Unable to place order. Check your details and try again.'); return;
      }
      setCart([]); setCustomerName(''); setPhone(''); setAddress('');
      setNotice('Order placed successfully!');
      go('orders');
    } catch { setCheckoutError('Unable to connect to the server.'); }
    finally { setPlacing(false); }
  }
  function openSearch() {
    go('home');
    setTimeout(() => searchRef.current?.focus(), 0);
  }
  const nav = [
    { label: 'Home', icon: '⌂', action: () => go('home'), active: page === 'home' },
    { label: 'Search', icon: '⌕', action: openSearch, active: false },
    { label: 'Orders', icon: '▤', action: openOrders, active: page === 'orders' },
    { label: 'Cart', icon: '🛒', action: () => go('cart'), active: page === 'cart', count },
    { label: 'Account', icon: '♙', action: () => { setAfterLogin('home'); go('account'); }, active: page === 'account' }
  ];

  return (
    <div className="foodapp">
      <header className="topbar">
        <div className="topbar-inner">
          <button className="brand" onClick={() => go('home')}><span className="brand-mark">f.</span> Food<span>App</span></button>
          <nav className="desktop-nav" aria-label="Main navigation">
            {nav.filter(n => n.label !== 'Search').map(n => <button key={n.label} className={n.active ? 'nav-link active' : 'nav-link'} onClick={n.action}>{n.label}{n.count > 0 && <span className="count">{n.count}</span>}</button>)}
          </nav>
          <button className="header-cart" aria-label={'Cart, ' + count + ' items'} onClick={() => go('cart')}>🛒 <span>{count}</span></button>
        </div>
      </header>

      <main className="main-content">
        {page === 'home' && <>
          <div className="home-intro">
            <div><p className="location">📍 {restaurants[0]?.address || 'Gulbarga, Karnataka'}</p><h1>{token ? 'Hello, ' + username + '!' : 'What are you craving?'}</h1></div>
            <button className="profile-button" onClick={() => go('account')} aria-label="Account">{token ? username[0]?.toUpperCase() || 'U' : '♙'}</button>
          </div>
          <div className="search-box"><span aria-hidden="true">⌕</span><input ref={searchRef} aria-label="Search food or restaurants" placeholder="Search food or restaurants" value={search} onChange={e => setSearch(e.target.value)} />{search && <button onClick={() => setSearch('')} aria-label="Clear search">×</button>}</div>
          {!query && <section className="hero-new">
            <div className="hero-copy"><h2>Good food.<br />Great moments.</h2><p>Discover your next favourite meal.</p><button className="hero-button" onClick={() => { setCategory('All dishes'); document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' }); }}>Explore menu →</button></div>
            <FoodImage item={heroFood} className="hero-image" />
          </section>}
          <section className="category-section">
            <h2>Explore the menu</h2>
            <div className="categories">
              {categories.map(c => {
                const item = c.words.length ? allFoods.find(i => c.words.some(w => i.name.toLowerCase().includes(w))) : heroFood;
                return <button className={category === c.name ? 'category active' : 'category'} key={c.name} onClick={() => setCategory(c.name)} aria-pressed={category === c.name}><FoodImage item={item} className="category-image" /><span>{c.name}</span></button>;
              })}
            </div>
          </section>
          <div id="menu" className="menu-section">
            {loading && <p className="panel">Loading your menu…</p>}
            {error && <p className="error-message" role="alert">{error}</p>}
            {!loading && !error && !visibleRestaurants.length && <div className="empty panel"><h2>No dishes found</h2><p>Try another search or browse all dishes.</p><button className="primary" onClick={() => { setSearch(''); setCategory('All dishes'); }}>Show all dishes</button></div>}
            {visibleRestaurants.map(r => <section key={r.id} className="restaurant-section">
              <div className="section-heading"><div><h2>{r.name}</h2><p>{r.address}</p></div><span>{r.items.length} dishes</span></div>
              <div className="menu-grid">
                {r.items.map(item => {
                  const qty = cart.find(i => i.id === item.id)?.quantity || 0;
                  return <article className="dish-card" key={item.id}>
                    <div className="dish-image-wrap"><FoodImage item={item} className="dish-image" /></div>
                    <div className="dish-body"><h3>{item.name}</h3>{item.description && <p className="description">{item.description}</p>}
                      <div className="dish-bottom"><strong>{money(item.price)}</strong>
                        {qty ? <div className="stepper"><button onClick={() => decreaseQuantity(item.id)} aria-label={'Remove one ' + item.name}>−</button><span>{qty}</span><button onClick={() => addToCart(item)} aria-label={'Add one ' + item.name}>+</button></div>
                          : <button className="add-button" onClick={() => addToCart(item)}>ADD +</button>}
                      </div></div>
                  </article>;
                })}
              </div>
            </section>)}
          </div>
        </>}

        {page === 'cart' && <section className="page-section">
          <div className="page-heading"><button className="back-button" onClick={() => go('home')} aria-label="Back to menu">←</button><div><h1>Checkout</h1><p>{count} {count === 1 ? 'item' : 'items'} in your cart</p></div></div>
          {!cart.length ? <div className="panel empty"><div className="empty-icon">🛒</div><h2>Your cart is empty</h2><p>Find something delicious on the menu.</p><button className="primary" onClick={() => go('home')}>Explore menu</button></div> :
            <form className="checkout-layout" onSubmit={placeOrder}>
              <div className="checkout-main">
                <section className="panel"><h2>Your order</h2>
                  {cart.map(item => <div className="checkout-item" key={item.id}><FoodImage item={item} className="cart-image" /><div className="cart-item-info"><h3>{item.name}</h3><p>{money(item.price)} each</p><button type="button" className="remove-link" onClick={() => removeFromCart(item.id)}>Remove</button></div><div className="cart-item-price"><strong>{money(Number(item.price) * item.quantity)}</strong><div className="stepper"><button type="button" onClick={() => decreaseQuantity(item.id)} aria-label={'Decrease ' + item.name}>−</button><span>{item.quantity}</span><button type="button" onClick={() => addToCart(item)} aria-label={'Increase ' + item.name}>+</button></div></div></div>)}
                </section>
                <section className="panel"><h2>Delivery details</h2>
                  <div className="field"><label htmlFor="full-name">Full name</label><input id="full-name" autoComplete="name" value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="Enter your name" required maxLength={100}/></div>
                  <div className="field"><label htmlFor="phone">Phone number</label><input id="phone" type="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Enter your mobile number" required maxLength={15}/></div>
                  <div className="field"><label htmlFor="address">Complete delivery address</label><textarea id="address" autoComplete="street-address" value={address} onChange={e => setAddress(e.target.value)} placeholder="House number, street, area and landmark" required /></div>
                  {token && savedAddresses.length > 0 && (
  <div className="field">
    <label>Saved addresses</label>

    <select
      id="saved-address-select"
defaultValue=""
      onChange={(e) => {
        const selected = savedAddresses.find(
          a => String(a.id) === e.target.value
        );

        if (selected) {
          setCustomerName(selected.customer_name);
          setPhone(selected.phone);
          setAddress(selected.address);
        }
      }}
    >
      <option value="">Select saved address</option>

      {savedAddresses.map(a => (
        <option key={a.id} value={a.id}>
          {a.label} - {a.address}
        </option>
      ))}
    </select>
    <button
  type="button"
  className="cancel-order-btn"
  onClick={() => {
    const id = document.getElementById(
      "saved-address-select"
    ).value;

    if (!id) {
      alert("Please select an address.");
      return;
    }

    deleteSavedAddress(id);
  }}
>
  Delete Address
</button>
<button
  type="button"
  className="primary full"
  onClick={() => {
    const id = document.getElementById(
      "saved-address-select"
    )?.value;

    if (!id) {
      alert("Please select an address.");
      return;
    }

    updateSavedAddress(id);
  }}
>
  Update Address
</button>
  </div>
)}
{token && (
  <div className="field">
    <label>Save delivery address</label>

    <select
      value={addressLabel}
      onChange={e => setAddressLabel(e.target.value)}
    >
      <option value="Home">Home</option>
      <option value="Work">Work</option>
      <option value="Other">Other</option>
    </select>

    <button
      type="button"
      className="primary full"
      onClick={() => {
        if (!customerName.trim() ||
            !phone.trim() ||
            !address.trim()) {
          alert("Please fill all delivery details.");
          return;
        }

        saveNewAddress();
      }}
    >
      Save Address
    </button>
  </div>
)}
                </section>
              </div>
              <aside className="checkout-side">
                <section className="panel"><h2>Payment method</h2><div className="cod"><span className="cod-icon">₹</span><div><strong>Cash on Delivery</strong><p>Pay when your food arrives.</p></div><span className="checkmark">✓</span></div></section>
                <section className="panel"><h2>Bill summary</h2><div className="bill-line"><span>Item total</span><strong>{money(total)}</strong></div><div className="bill-line"><span>Delivery fee</span><span className="free">FREE</span></div><div className="bill-line bill-total"><strong>Total payable</strong><strong>{money(total)}</strong></div>
                  {checkoutError && <p className="error-message" role="alert">{checkoutError}</p>}
                  {!token ? <button type="button" className="primary full" onClick={() => { setAfterLogin('cart'); go('account'); }}>Sign in to place order →</button> : <button className="primary full" disabled={placing} type="submit">{placing ? 'Placing order…' : 'Place order · ' + money(total)}</button>}
                </section>
              </aside>
            </form>}
        </section>}

        {page === 'account' && <section className="account-page">
          <div className="panel account-panel">
            <div className="brand-mark large">f.</div>
            {token ? <><h1>Your account</h1><p>Signed in as <strong>{username}</strong></p><button className="primary full" onClick={openOrders}>View my orders</button><button className="outline full" onClick={() => logout()}>Log out</button></> : <>
              <h1>{isRegister ? 'Create account' : 'Welcome back'}</h1><p>{isRegister ? 'Join FoodApp to order your favourites.' : 'Sign in to place orders and track your delivery.'}</p>
              <form onSubmit={handleAuth}>
                <div className="field"><label htmlFor="username">Username</label><input id="username" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} required placeholder="Your username" /></div>
                {isRegister && <div className="field"><label htmlFor="email">Email address</label><input id="email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="you@example.com" /></div>}
                <div className="field"><label htmlFor="password">Password</label><input id="password" type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} minLength={isRegister ? 8 : undefined} value={password} onChange={e => setPassword(e.target.value)} required placeholder="Enter password" /></div>
                {authMessage && <p className="form-message" role="status">{authMessage}</p>}
                <button className="primary full" disabled={authBusy}>{authBusy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}</button>
              </form>
              <button className="text-button full" onClick={() => { setIsRegister(!isRegister); setAuthMessage(''); setPassword(''); }}>{isRegister ? 'Already a customer? Sign in' : 'New to FoodApp? Create an account'}</button>
            </>}
          </div>
        </section>}

        {page === 'orders' && <section className="page-section">
          <div className="page-heading"><button className="back-button" onClick={() => go('home')} aria-label="Back to menu">←</button><div><h1>My orders</h1><p>Track your orders and see your history.</p></div>{token && <button className="outline refresh-button" onClick={() => fetchMyOrders()} disabled={ordersBusy}>Refresh</button>}</div>
          {!token ? <div className="panel empty"><h2>Sign in to view your orders</h2><button className="primary" onClick={() => { setAfterLogin('orders'); go('account'); }}>Sign in</button></div> : <>
            {ordersBusy && <p className="panel">Loading orders…</p>}
            {orderError && <p className="error-message" role="alert">{orderError}</p>}
            {!ordersBusy && !orderError && !myOrders.length && <div className="panel empty"><h2>No orders yet</h2><p>Your new orders will appear here.</p><button className="primary" onClick={() => go('home')}>Explore menu</button></div>}
            <div className="orders-grid">{myOrders.map(order => {
              const current = steps.indexOf(order.status);
              const items = Array.isArray(order.items) ? order.items : [];
              return <article className="panel order-panel" key={order.id}>
                <div className="order-heading"><div><h2>Order #{order.id}</h2>{order.created_at && <p>{new Date(order.created_at).toLocaleString('en-IN')}</p>}</div><span className={'status-badge ' + String(order.status).toLowerCase().replaceAll(' ', '-')}>{order.status}</span></div>
                {order.status !== 'Cancelled' && current >= 0 && <ol className="tracking">{steps.map((step, idx) => <li key={step} className={idx <= current ? 'complete' : ''} aria-current={idx === current ? 'step' : undefined}><span>{idx <= current ? '✓' : idx + 1}</span>{step}</li>)}</ol>}
                {items.map((item, i) => <div className="bill-line" key={i}><span>{item.name || 'Food item'} × {item.quantity || 1}</span><strong>{money(Number(item.price || 0) * (item.quantity || 1))}</strong></div>)}
                <div className="order-details"><p><strong>Delivery to:</strong> {order.customer_name}</p><p>{order.address}</p><p>Payment: {order.payment_method || 'Cash on Delivery'}</p></div>
                <div className="bill-line bill-total"><strong>Total</strong><strong>{money(order.total)}</strong></div>
              
              {["Pending", "Confirmed"].includes(order.status) && (
  <button
    className="cancel-order-btn"
    onClick={() => cancelOrder(order.id)}
  >
    Cancel Order
  </button>
)}
{["Delivered", "Cancelled"].includes(order.status) && (
  <button
    className="reorder-btn"
    onClick={() => reorder(order)}
  >
    ↻ Reorder
  </button>
)}
</article>;
            })}</div>
          </>}
        </section>}
      </main>

      {page === 'home' && count > 0 && <div className="cart-banner"><div><strong>{count} {count === 1 ? 'item' : 'items'} · {money(total)}</strong><small>Your cart</small></div><button onClick={() => go('cart')}>View cart →</button></div>}
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {nav.map(n => <button key={n.label} className={n.active ? 'active' : ''} onClick={n.action}><span className="mobile-icon" aria-hidden="true">{n.icon}{n.count > 0 && <b>{n.count}</b>}</span><span>{n.label}</span></button>)}
      </nav>
      {notice && <div className="toast" role="status">{notice}</div>}
    </div>
  );
}

export default App;
