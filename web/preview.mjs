function resolveDimension(dimension, parentLength) {
  return (dimension?.Scale ?? 0) * parentLength + (dimension?.Offset ?? 0);
}

function color(value, transparency = 0) {
  if (!value || value.__type !== "Color3") return "rgba(45, 78, 116, .75)";
  const r = Math.round((value.R ?? 0) * 255);
  const g = Math.round((value.G ?? 0) * 255);
  const b = Math.round((value.B ?? 0) * 255);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, 1 - transparency)})`;
}

function renderNode(node, parent, parentRect) {
  const p = node.properties ?? {};
  const pos = p.Position ?? { X: {}, Y: {} };
  const size = p.Size ?? { X: { Offset: 100 }, Y: { Offset: 100 } };
  const anchor = p.AnchorPoint ?? { X: 0, Y: 0 };
  const width = Math.max(0, resolveDimension(size.X, parentRect.width));
  const height = Math.max(0, resolveDimension(size.Y, parentRect.height));
  const x = resolveDimension(pos.X, parentRect.width) - (anchor.X ?? 0) * width;
  const y = resolveDimension(pos.Y, parentRect.height) - (anchor.Y ?? 0) * height;
  const element = document.createElement("div");
  element.className = "preview-node";
  element.dataset.className = node.className;
  element.style.left = `${x}px`;
  element.style.top = `${y}px`;
  element.style.width = `${width}px`;
  element.style.height = `${height}px`;
  element.style.zIndex = String(p.ZIndex ?? 1);
  element.style.display = p.Visible === false ? "none" : "";
  element.style.backgroundColor = color(p.BackgroundColor3, p.BackgroundTransparency ?? 0);
  element.style.color = color(p.TextColor3, p.TextTransparency ?? 0);
  element.style.transform = p.Rotation ? `rotate(${p.Rotation}deg)` : "";
  if (node.className === "TextLabel" || node.className === "TextButton" || node.className === "TextBox") {
    element.textContent = p.Text ?? "";
    element.classList.add("text-node");
    element.style.fontSize = `${p.TextSize ?? 14}px`;
    if (node.className === "TextButton") element.classList.add("button-node");
  } else if (node.className === "ImageLabel" || node.className === "ImageButton") {
    element.classList.add("image-node");
  }
  if (p.ClipsDescendants) element.style.overflow = "hidden";
  parent.append(element);
  const childRect = { width, height };
  for (const child of node.children ?? []) renderNode(child, element, childRect);
}

export function renderPreview(snapshot, stage) {
  stage.replaceChildren();
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  let count = 0;
  for (const root of snapshot?.roots ?? []) {
    if (root.className !== "ScreenGui") continue;
    for (const child of root.children ?? []) {
      renderNode(child, stage, { width, height });
      count++;
    }
  }
  if (!count) {
    const empty = document.createElement("div");
    empty.className = "preview-empty";
    empty.innerHTML = '<div class="empty-icon">▧</div><strong>No supported GUI objects</strong><span>Create a ScreenGui under LocalPlayer.PlayerGui and add Frame, TextLabel, or button instances.</span>';
    stage.append(empty);
  }
  return count;
}
