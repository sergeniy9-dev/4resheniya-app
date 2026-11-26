export function validateDeviceProduct(value, deviceType) {
  if (value == null) return null;
  if (value.deviceType !== deviceType || !['catalog', 'custom'].includes(value.supply)) throw Error('Изделие должно соответствовать типу прибора.');
  const result = { deviceType, supply: value.supply };
  for (const key of ['name', 'manufacturer', 'article', 'source', 'note']) {
    if (typeof value[key] !== 'string' || value[key].length > (key === 'note' || key === 'source' ? 1000 : 160)) throw Error('Проверьте описание изделия.');
    result[key] = value[key].trim();
  }
  if (!result.name || !result.source) throw Error('Укажите изделие и источник: каталог либо задание на изготовление.');
  if (!/^#[0-9a-f]{6}$/i.test(value.color)) throw Error('Проверьте цвет изделия.');
  result.color = value.color;
  for (const key of ['widthMm', 'heightMm', 'depthMm']) {
    if (value[key] != null && (!Number.isFinite(value[key]) || value[key] < 5 || value[key] > 2000)) throw Error('Габариты изделия: 5–2000 мм либо не заданы.');
    result[key] = value[key] ?? null;
  }
  return result;
}

export function deviceProductLabel(device) {
  const product = device.product;
  return product ? [product.manufacturer, product.name, product.article].filter(Boolean).join(' · ') : '';
}

export function assignDeviceProduct(project, deviceId, product) {
  const target = project.devices.find(device => device.id === deviceId);
  if (!target) throw Error('Прибор больше не существует.');
  const next = validateDeviceProduct(product, target.type);
  return { devices: project.devices.map(device => {
    if (device.id !== deviceId) return device;
    const updated = { ...device };
    if (next) updated.product = next;
    else delete updated.product;
    return updated;
  }) };
}
