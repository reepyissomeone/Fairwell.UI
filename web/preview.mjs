import { computeUIGridLayout, computeUIListLayout } from "../runtime/ui/layout.mjs";
import { UDim, UDim2, Vector2 } from "../runtime/ui/geometry.mjs";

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

function computeChildPositions(node, parentRect) {
  const gridNode = node.children?.find(child => child.className === "UIGridLayout");
  const listNode = node.children?.find(child => child.className === "UIListLayout");
  const layoutNode = gridNode ?? listNode;
  if (!layoutNode) return null;
  const layout = layoutNode.properties ?? {};
  const paddingNode = node.children?.find(child => child.className === "UIPadding");
  const padding = paddingNode?.properties ?? {};
  const toUDim = value => new UDim(value?.Scale ?? 0, value?.Offset ?? 0);
  const children = (node.children ?? [])
    .filter(child => !["UIListLayout", "UIGridLayout", "UIPadding", "UICorner", "UIStroke", "UIAspectRatioConstraint", "UISizeConstraint"].includes(child.className))
    .map(child => {
      const properties = child.properties ?? {};
      const size = properties.Size ?? { X: {}, Y: {} };
      return {
        name: properties.Name ?? child.className,
        layoutOrder: properties.LayoutOrder ?? 0,
        size: new Vector2(resolveDimension(size.X, parentRect.width), resolveDimension(size.Y, parentRect.height)),
        node: child
      };
    });
  try {
    const parentSize = new Vector2(parentRect.width, parentRect.height);
    if (gridNode) {
      const toUDim2 = value => new UDim2(
        value?.X?.Scale ?? 0, value?.X?.Offset ?? 0,
        value?.Y?.Scale ?? 0, value?.Y?.Offset ?? 0
      );
      const result = computeUIGridLayout(children.map(({ name, layoutOrder, node }) => ({ name, layoutOrder, node })), parentSize, {
        FillDirection: layout.FillDirection?.Name ?? "Horizontal",
        FillDirectionMaxCells: layout.FillDirectionMaxCells ?? 0,
        StartCorner: layout.StartCorner?.Name ?? "TopLeft",
        SortOrder: layout.SortOrder?.Name ?? "LayoutOrder",
        CellSize: toUDim2(layout.CellSize),
        CellPadding: toUDim2(layout.CellPadding),
        uiPadding: {
          PaddingLeft: toUDim(padding.PaddingLeft),
          PaddingRight: toUDim(padding.PaddingRight),
          PaddingTop: toUDim(padding.PaddingTop),
          PaddingBottom: toUDim(padding.PaddingBottom)
        }
      });
      return new Map(result.placements.map(placement => [placement.child.node, placement]));
    }
    const result = computeUIListLayout(children, parentSize, {
      FillDirection: layout.FillDirection?.Name ?? "Vertical",
      HorizontalAlignment: layout.HorizontalAlignment?.Name ?? "Left",
      VerticalAlignment: layout.VerticalAlignment?.Name ?? "Top",
      SortOrder: layout.SortOrder?.Name ?? "LayoutOrder",
      Padding: toUDim(layout.Padding),
      uiPadding: {
        PaddingLeft: toUDim(padding.PaddingLeft),
        PaddingRight: toUDim(padding.PaddingRight),
        PaddingTop: toUDim(padding.PaddingTop),
        PaddingBottom: toUDim(padding.PaddingBottom)
      }
    });
    return new Map(result.placements.map(placement => [placement.child.node, placement]));
  } catch {
    return null;
  }
}

function renderNode(node, parent, parentRect, positionOverride = null, sizeOverride = null) {
  const p = node.properties ?? {};
  const pos = p.Position ?? { X: {}, Y: {} };
  const size = p.Size ?? { X: { Offset: 100 }, Y: { Offset: 100 } };
  const anchor = p.AnchorPoint ?? { X: 0, Y: 0 };
  let width = Math.max(0, sizeOverride?.x ?? resolveDimension(size.X, parentRect.width));
  let height = Math.max(0, sizeOverride?.y ?? resolveDimension(size.Y, parentRect.height));
  const aspect = (node.children ?? []).find(child => child.className === "UIAspectRatioConstraint");
  if (aspect) {
    const constraint = aspect.properties ?? {};
    const ratio = Number(constraint.AspectRatio ?? 1);
    if (Number.isFinite(ratio) && ratio > 0) {
      const scaleWithParent = constraint.AspectType?.Name === "ScaleWithParentSize";
      const maxWidth = scaleWithParent ? parentRect.width : width;
      const maxHeight = scaleWithParent ? parentRect.height : height;
      if (constraint.DominantAxis?.Name === "Height") {
        height = Math.min(maxHeight, maxWidth / ratio);
        width = height * ratio;
      } else {
        width = Math.min(maxWidth, maxHeight * ratio);
        height = width / ratio;
      }
    }
  }
  const sizeConstraint = (node.children ?? []).find(child => child.className === "UISizeConstraint");
  if (sizeConstraint) {
    const constraint = sizeConstraint.properties ?? {};
    const min = constraint.MinSize ?? { X: 0, Y: 0 };
    const max = constraint.MaxSize ?? { X: Number.POSITIVE_INFINITY, Y: Number.POSITIVE_INFINITY };
    const minX = Math.max(0, min.X ?? 0), minY = Math.max(0, min.Y ?? 0);
    const maxX = max.X ?? Number.POSITIVE_INFINITY, maxY = max.Y ?? Number.POSITIVE_INFINITY;
    if (minX <= maxX && minY <= maxY) {
      width = Math.max(minX, Math.min(maxX, width));
      height = Math.max(minY, Math.min(maxY, height));
    }
  }
  const x = (positionOverride?.x ?? resolveDimension(pos.X, parentRect.width)) - (anchor.X ?? 0) * width;
  const y = (positionOverride?.y ?? resolveDimension(pos.Y, parentRect.height)) - (anchor.Y ?? 0) * height;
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
    element.style.whiteSpace = p.TextWrapped || p.TextScaled ? "pre-wrap" : "pre";
    element.style.overflowWrap = p.TextWrapped || p.TextScaled ? "anywhere" : "normal";
    const horizontal = p.TextXAlignment?.Name ?? "Left";
    const vertical = p.TextYAlignment?.Name ?? "Center";
    element.style.justifyContent = horizontal === "Center" ? "center" : horizontal === "Right" ? "flex-end" : "flex-start";
    element.style.alignItems = vertical === "Top" ? "flex-start" : vertical === "Bottom" ? "flex-end" : "center";
    if ((p.TextStrokeTransparency ?? 1) < 1) {
      element.style.webkitTextStroke = `1px ${color(p.TextStrokeColor3, p.TextStrokeTransparency)}`;
    }
    if (node.className === "TextButton") element.classList.add("button-node");
  } else if (node.className === "ImageLabel" || node.className === "ImageButton") {
    element.classList.add("image-node");
  }
  const corner = (node.children ?? []).find(child => child.className === "UICorner");
  if (corner) {
    const radius = corner.properties?.CornerRadius ?? {};
    const radiusPx = Math.max(0, (radius.Scale ?? 0) * Math.min(width, height) + (radius.Offset ?? 0));
    element.style.borderRadius = `${radiusPx}px`;
  }
  const stroke = (node.children ?? []).find(child => child.className === "UIStroke");
  if (stroke) {
    const strokeProps = stroke.properties ?? {};
    const thickness = Math.max(0, strokeProps.Thickness ?? 1);
    element.style.outline = `${thickness}px solid ${color(strokeProps.Color, strokeProps.Transparency ?? 0)}`;
    element.style.outlineOffset = `${-thickness}px`;
    if (corner) element.style.overflow = "visible";
  }
  const isScrollingFrame = node.className === "ScrollingFrame";
  if (isScrollingFrame) {
    const direction = p.ScrollingDirection?.Name ?? "XY";
    const enabled = p.ScrollingEnabled !== false;
    element.style.overflowX = enabled && (direction === "X" || direction === "XY") ? "auto" : "hidden";
    element.style.overflowY = enabled && (direction === "Y" || direction === "XY") ? "auto" : "hidden";
    const canvasSize = p.CanvasSize ?? { X: {}, Y: {} };
    const canvasWidth = direction === "Y" ? width : Math.max(width, resolveDimension(canvasSize.X, width));
    const canvasHeight = direction === "X" ? height : Math.max(height, resolveDimension(canvasSize.Y, height));
    const canvas = document.createElement("div");
    canvas.className = "preview-scroll-canvas";
    canvas.style.position = "relative";
    canvas.style.width = `${canvasWidth}px`;
    canvas.style.height = `${canvasHeight}px`;
    canvas.style.minWidth = "100%";
    canvas.style.minHeight = "100%";
    element.append(canvas);
    const childRect = { width: canvasWidth, height: canvasHeight };
    const positions = computeChildPositions(node, childRect);
    for (const child of node.children ?? []) {
      if (["UIListLayout", "UIGridLayout", "UIPadding", "UICorner", "UIStroke", "UIAspectRatioConstraint", "UISizeConstraint"].includes(child.className)) continue;
      const placement = positions?.get(child);
      renderNode(child, canvas, childRect, placement?.position ?? null, placement?.size ?? null);
    }
    const canvasPosition = p.CanvasPosition ?? { X: 0, Y: 0 };
    element.scrollLeft = Math.max(0, canvasPosition.X ?? 0);
    element.scrollTop = Math.max(0, canvasPosition.Y ?? 0);
  } else {
    if (p.ClipsDescendants) element.style.overflow = "hidden";
    const childRect = { width, height };
    const positions = computeChildPositions(node, childRect);
    for (const child of node.children ?? []) {
      if (["UIListLayout", "UIGridLayout", "UIPadding", "UICorner", "UIStroke", "UIAspectRatioConstraint"].includes(child.className)) continue;
      const placement = positions?.get(child);
      renderNode(child, element, childRect, placement?.position ?? null, placement?.size ?? null);
    }
  }
  parent.append(element);
}

export function renderPreview(snapshot, stage) {
  stage.replaceChildren();
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  let count = 0;
  const roots = [...(snapshot?.roots ?? [])].map((root, index) => ({ root, index }))
    .sort((a, b) => (a.root.properties?.DisplayOrder ?? 0) - (b.root.properties?.DisplayOrder ?? 0) || a.index - b.index);
  for (const { root } of roots) {
    if (root.className !== "ScreenGui" || root.properties?.Enabled === false) continue;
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
