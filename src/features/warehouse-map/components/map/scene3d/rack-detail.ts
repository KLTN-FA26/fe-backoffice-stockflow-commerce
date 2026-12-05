/**
 * Chi tiết bề mặt cột kệ 3D, không tải file nào: lỗ đục trên cột là texture vẽ bằng canvas (kệ dạng khối, owner
 * 2026-12-05: beam, sàn lưới, pallet đã bỏ). Vẫn là MỘT `InstancedMesh` cho cả kho (`PartsMesh`).
 *
 * Instancing kéo giãn một hình đơn vị theo cỡ từng chi tiết, nên texture theo UV sẽ giãn theo (cột 6 m thưa lỗ hơn
 * cột 3 m). Lỗ cột vì vậy lấy toạ độ texture theo MÉT THẾ GIỚI trong shader: 1 ô texture = cố định
 * bao nhiêu mét, kệ cao thấp to nhỏ đều đúng tỉ lệ.
 */

import { CanvasTexture, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from "three";

/** Một ô texture lỗ cột = 1 m chiều cao (13 lỗ ≈ bước 77 mm như cột kệ thật). */
const HOLE_TILE_M = 1;

function canvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  color = true,
) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  const ctx = element.getContext("2d");
  if (ctx) draw(ctx);
  const texture = new CanvasTexture(element);
  if (color) texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** Thay toạ độ texture (`vMapUv` / `vAlphaMapUv`) bằng toạ độ thế giới (m) chia cỡ ô — sau `uv_vertex`. */
function worldUv(material: MeshStandardMaterial, varying: string, expr: string) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `#include <uv_vertex>
      {
        vec4 sfWorld = modelMatrix * instanceMatrix * vec4(position, 1.0);
        ${varying} = ${expr};
      }`,
    );
  };
  // Hai vật liệu cùng tham số mà khác shader → khoá cache riêng
  material.customProgramCacheKey = () => `${varying}:${expr}`;
}

/** Cột kệ có hàng lỗ giọt nước; màu sơn nhân vào texture trắng, lỗ tô màu tối `shade` (token cảnh). */
export function uprightMaterial(color: string, shade: string): MeshStandardMaterial {
  const map = canvasTexture(32, 256, (ctx) => {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 32, 256);
    ctx.fillStyle = shade;
    const pitch = 256 / 13;
    for (let i = 0; i < 13; i += 1) {
      const y = i * pitch + pitch * 0.22;
      ctx.beginPath();
      ctx.arc(16, y + 3, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(13.8, y + 3, 4.4, pitch * 0.38);
    }
  });
  const material = new MeshStandardMaterial({ color, map, metalness: 0.1, roughness: 0.35 });
  worldUv(material, "vMapUv", `vec2(uv.x, sfWorld.y / ${HOLE_TILE_M.toFixed(2)})`);
  return material;
}
