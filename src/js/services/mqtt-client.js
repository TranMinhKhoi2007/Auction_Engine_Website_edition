/**
 * AUCTION ENGINE - REALTIME MQTT WEBSOCKET CLIENT
 * Connects to EMQX public broker for real-time bid sync, room state updates and auction events.
 * Only imported in pages that require real-time synchronization (e.g. live-room, seller-studio, auctions).
 */

const DEFAULT_BROKER = 'wss://broker.emqx.io:8084/mqtt';
let activeClient = null;
const clientId = 'ae_client_' + Math.random().toString(16).substring(2, 10);

export function getMqttClientId() {
  return clientId;
}

export function isMqttConnected() {
  return activeClient && activeClient.connected;
}

export async function ensureMqttLibrary() {
  if (typeof window !== 'undefined' && window.mqtt && typeof window.mqtt.connect === 'function') {
    return window.mqtt;
  }

  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('Window not available'));
    
    // Check if script tag is already in DOM
    const existing = document.querySelector('script[data-mqtt-lib]');
    if (existing) {
      if (window.mqtt) return resolve(window.mqtt);
      existing.addEventListener('load', () => resolve(window.mqtt));
      existing.addEventListener('error', () => reject(new Error('Failed to load MQTT script')));
      return;
    }

    const script = document.createElement('script');
    script.setAttribute('data-mqtt-lib', 'true');
    script.src = import.meta.env.BASE_URL + 'js/mqtt.min.js';
    script.onload = () => {
      if (window.mqtt) resolve(window.mqtt);
      else reject(new Error('MQTT library unavailable'));
    };
    script.onerror = () => reject(new Error('Failed to load MQTT script'));
    document.head.appendChild(script);
  });
}

export async function connectMqtt({
  topic,
  brokerUrl = DEFAULT_BROKER,
  onConnect,
  onMessage,
  onError
} = {}) {
  try {
    const mqttLib = await ensureMqttLibrary();
    if (!mqttLib || typeof mqttLib.connect !== 'function') {
      console.warn('[MQTT] Client library unavailable.');
      return null;
    }

    const client = mqttLib.connect(brokerUrl, {
      clientId,
      clean: true,
      connectTimeout: 5000,
      reconnectPeriod: 8000
    });

    activeClient = client;

    client.on('connect', () => {
      console.log('[MQTT] Connected to broker:', brokerUrl);
      if (topic) {
        client.subscribe(topic, { qos: 1 }, (err) => {
          if (err) console.error('[MQTT] Subscription error on', topic, err);
          else console.log('[MQTT] Subscribed to topic:', topic);
        });
      }
      if (typeof onConnect === 'function') onConnect(client);
    });

    client.on('message', (msgTopic, payload) => {
      try {
        const data = JSON.parse(payload.toString());
        if (typeof onMessage === 'function') onMessage(msgTopic, data);
      } catch (e) {
        console.warn('[MQTT] Error parsing message:', e);
      }
    });

    client.on('error', (err) => {
      console.warn('[MQTT] Connection error:', err);
      if (typeof onError === 'function') onError(err);
    });

    if (typeof window !== 'undefined') {
      window.mqttClient = client;
      window.mqttTopic = topic;
      window.mqttClientId = clientId;
    }

    return client;
  } catch (err) {
    console.warn('[MQTT] Initialization failed:', err);
    return null;
  }
}

export function publishMqtt(topic, payload) {
  if (activeClient && activeClient.connected) {
    const body = typeof payload === 'string' ? payload : JSON.stringify({
      ...payload,
      senderId: clientId,
      timestamp: Date.now()
    });
    activeClient.publish(topic, body, { qos: 1 });
    return true;
  }
  return false;
}

export function setupGlobalRoomSync(store) {
  if (!store) return;
  const globalTopic = 'aurelia/auction/global/rooms';
  return connectMqtt({
    topic: globalTopic,
    onMessage: (topic, data) => {
      if (!data || !data.room) return;
      if (data.senderId === clientId) return; // ignore self
      if (data.type === 'NEW_GLOBAL_ROOM' || data.type === 'GLOBAL_ROOM_UPDATE') {
        const rooms = store.getRooms();
        const incoming = data.room;
        const idx = rooms.findIndex(r => r.roomId === incoming.roomId || r.roomPin === incoming.roomPin);
        if (idx === -1) {
          rooms.unshift(incoming);
        } else {
          rooms[idx] = { ...rooms[idx], ...incoming };
        }
        localStorage.setItem(store.STORAGE_KEYS.ROOMS, JSON.stringify(rooms));
        store.broadcast('ROOMS_UPDATED', { rooms });
        store.notify('ROOMS_UPDATED', { rooms });
      }
    }
  });
}

export function disconnectMqtt() {
  if (activeClient) {
    try {
      activeClient.end(true);
    } catch (e) {}
    activeClient = null;
  }
}

export default {
  connectMqtt,
  publishMqtt,
  setupGlobalRoomSync,
  disconnectMqtt,
  getMqttClientId,
  isMqttConnected
};
