export function showcaseChannelLabel(channel) {
  const label = document.createElement("span");
  label.className = "showcase-channel-label";

  const icon = document.createElement("span");
  icon.className = "showcase-channel-icon";
  icon.setAttribute("aria-hidden", "true");
  const fallback = () => {
    icon.dataset.fallback = "";
    icon.textContent = channel.monogram || channel.name.match(/[\p{L}\p{N}]/gu)?.slice(0, 2).join("").toUpperCase() || "•";
  };
  if (channel.icon) {
    const image = document.createElement("img");
    image.src = channel.icon;
    image.alt = "";
    image.width = 28;
    image.height = 28;
    image.addEventListener("error", fallback, {once: true});
    icon.append(image);
  } else {
    fallback();
  }
  const name = document.createElement("span");
  name.textContent = channel.name;
  label.append(icon, name);
  return label;
}
