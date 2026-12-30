/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 30/12/2026
Nội dung: Đổi mặt màn hình 3D thành matrix3d để trình duyệt ghép video đúng vào vỏ máy.
*/
import { Matrix4, Mesh, PerspectiveCamera, Vector3 } from 'three'

// Trình duyệt ghép video trực tiếp, không tải từng khung hình lên GPU qua WebGL.
// Dựng phép chiếu từ ba đỉnh UV để màn hình và vỏ dùng chính xác cùng camera.
// left là mép trái của khung vẽ tính trên slide, dùng khi khung vẽ hẹp hơn slide.
export function project(screen: Mesh, camera: PerspectiveCamera, width: number, height: number, view = 1920, left = 0) {
  const { position, uv } = screen.geometry.attributes
  function corner(u: number, v: number) {
    for (let i = 0; i < uv.count; i++) {
      if (uv.getX(i) === u && uv.getY(i) === v)
        return new Vector3().fromBufferAttribute(position, i).applyMatrix4(screen.matrixWorld)
    }
    throw new Error('Thiếu góc màn hình')
  }
  const origin = corner(0, 0)
  const right = corner(1, 0).sub(origin).divideScalar(width)
  const down = corner(0, 1).sub(origin).divideScalar(height)
  const plane = new Matrix4().makeBasis(right, down, right.clone().cross(down).normalize()).setPosition(origin)
  const half = view / 2
  const pixels = new Matrix4().set(half, 0, 0, left + half, 0, -540, 0, 540, 0, 0, 1, 0, 0, 0, 0, 1)
  const m = pixels.multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse).multiply(plane)
  m.multiplyScalar(1 / m.elements[15])
  // Giữ phép chia phối cảnh, đưa ảnh về lớp z = 0 của trang.
  m.elements[2] = m.elements[6] = m.elements[14] = 0
  m.elements[10] = 1
  return `matrix3d(${m.elements.join(',')})`
}
