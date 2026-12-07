import * as Location from 'expo-location';
import { Linking, Platform } from 'react-native';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

/**
 * Xin quyền và lấy vị trí GPS hiện tại
 */
export async function getCurrentLocation(): Promise<Coordinates | null> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Ứng dụng cần quyền truy cập vị trí để lưu tọa độ thửa ruộng.');
  }
  const loc = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  return {
    latitude: loc.coords.latitude,
    longitude: loc.coords.longitude,
  };
}

/**
 * Mở Google Maps chỉ đường đến tọa độ
 */
export function openGoogleMapsDirections(lat: number, lng: number, label?: string): void {
  const encodedLabel = encodeURIComponent(label || 'Thửa ruộng');
  const googleMapsUrl = Platform.select({
    android: `google.navigation:q=${lat},${lng}&label=${encodedLabel}`,
    ios: `maps:0,0?q=${lat},${lng}(${encodedLabel})`,
    default: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
  });

  const webFallback = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

  Linking.canOpenURL(googleMapsUrl).then((supported) => {
    if (supported) {
      Linking.openURL(googleMapsUrl);
    } else {
      Linking.openURL(webFallback);
    }
  });
}

/**
 * Mở Google Maps để xem vị trí (không chỉ đường)
 */
export function openGoogleMapsLocation(lat: number, lng: number, label?: string): void {
  const encodedLabel = encodeURIComponent(label || 'Thửa ruộng');
  const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}&query_place_id=${encodedLabel}`;
  Linking.openURL(url);
}

/**
 * Format tọa độ GPS hiển thị
 */
export function formatCoords(lat: number | null, lng: number | null): string {
  if (lat == null || lng == null) return 'Chưa có tọa độ';
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}

