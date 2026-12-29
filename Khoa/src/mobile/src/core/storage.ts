// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Lưu danh sách vé và mã phiên trong SQLite, mỗi mã bí mật ở một khóa Keychain

import * as SecureStore from 'expo-secure-store'
import storage from 'expo-sqlite/kv-store'

export const read = (key: string) => storage.getItem(key)
export const write = (key: string, value: string) => storage.setItem(key, value)
export const getToken = (id: number) => SecureStore.getItemAsync('ticket.' + id)
export const putToken = (id: number, token: string) => SecureStore.setItemAsync('ticket.' + id, token)
export const dropToken = (id: number) => SecureStore.deleteItemAsync('ticket.' + id)
