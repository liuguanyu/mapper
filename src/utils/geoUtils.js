// 地理数据处理工具函数

/**
 * 投影坐标转换 (经纬度转SVG坐标)
 * @param {number} lon 经度
 * @param {number} lat 纬度 
 * @param {object} bounds 边界范围
 * @param {number} width SVG宽度
 * @param {number} height SVG高度
 */
export function projectToSVG(lon, lat, bounds, width = 1000, height = 800) {
  const { minLon, maxLon, minLat, maxLat } = bounds
  
  const x = ((lon - minLon) / (maxLon - minLon)) * width
  const y = height - ((lat - minLat) / (maxLat - minLat)) * height
  
  return { x, y }
}

/**
 * 计算地理边界
 * @param {object} geoData GeoJSON数据
 */
export function calculateGeoBounds(geoData) {
  let minLon = Infinity, maxLon = -Infinity
  let minLat = Infinity, maxLat = -Infinity
  
  if (geoData.features) {
    geoData.features.forEach(feature => {
      if (feature.geometry && feature.geometry.coordinates) {
        const coords = feature.geometry.coordinates
        
        const processCoords = (coordArray) => {
          coordArray.forEach(coord => {
            if (Array.isArray(coord[0])) {
              processCoords(coord)
            } else {
              const [lon, lat] = coord
              minLon = Math.min(minLon, lon)
              maxLon = Math.max(maxLon, lon)
              minLat = Math.min(minLat, lat)
              maxLat = Math.max(maxLat, lat)
            }
          })
        }
        
        processCoords(coords)
      }
    })
  }
  
  return { minLon, maxLon, minLat, maxLat }
}

/**
 * 坐标转换为SVG路径（带投影）
 * @param {Array} coordinates 坐标数组
 * @param {object} bounds 边界范围
 * @param {number} width SVG宽度
 * @param {number} height SVG高度
 */
export function coordinatesToSVGPath(coordinates, bounds, width = 1000, height = 800) {
  if (!coordinates || coordinates.length === 0) return ''
  
  const firstPoint = projectToSVG(coordinates[0][0], coordinates[0][1], bounds, width, height)
  let path = `M ${firstPoint.x} ${firstPoint.y}`
  
  for (let i = 1; i < coordinates.length; i++) {
    const point = projectToSVG(coordinates[i][0], coordinates[i][1], bounds, width, height)
    path += ` L ${point.x} ${point.y}`
  }
  
  path += ' Z'
  return path
}

/**
 * 省份代码到名称的映射
 */
export const PROVINCE_NAMES = {
  '110000': '北京市',
  '120000': '天津市',
  '130000': '河北省',
  '140000': '山西省',
  '150000': '内蒙古自治区',
  '210000': '辽宁省',
  '220000': '吉林省',
  '230000': '黑龙江省',
  '310000': '上海市',
  '320000': '江苏省',
  '330000': '浙江省',
  '340000': '安徽省',
  '350000': '福建省',
  '360000': '江西省',
  '370000': '山东省',
  '410000': '河南省',
  '420000': '湖北省',
  '430000': '湖南省',
  '440000': '广东省',
  '450000': '广西壮族自治区',
  '460000': '海南省',
  '500000': '重庆市',
  '510000': '四川省',
  '520000': '贵州省',
  '530000': '云南省',
  '540000': '西藏自治区',
  '610000': '陕西省',
  '620000': '甘肃省',
  '630000': '青海省',
  '640000': '宁夏回族自治区',
  '650000': '新疆维吾尔自治区',
  '710000': '台湾省',
  '810000': '香港特别行政区',
  '820000': '澳门特别行政区'
}

/**
 * 获取省份名称
 * @param {string} code 省份代码
 */
export function getProvinceName(code) {
  return PROVINCE_NAMES[code] || code
}

/**
 * 中国地图的标准边界（大致范围）
 */
export const CHINA_BOUNDS = {
  minLon: 73,    // 最西端
  maxLon: 135,   // 最东端
  minLat: 18,    // 最南端
  maxLat: 54     // 最北端
}
