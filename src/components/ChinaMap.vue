<template>
  <div class="china-map-container">
    <div v-if="loading" class="loading">加载中国地图...</div>
    <svg v-else class="svg-map" :viewBox="viewBox">
      <g v-for="province in provinces" :key="province.code">
        <path 
          v-for="(path, index) in province.paths"
          :key="`${province.code}-${index}`"
          :d="path"
          :class="['province-path', { selected: province.code === selectedProvince }]"
          @click="handleProvinceClick(province.code)"
          :title="province.name"
        />
      </g>
      
      <!-- 南海小地图 -->
      <g class="south-china-sea-group" transform="translate(800, 550)">
        <rect x="0" y="0" width="120" height="150" fill="white" stroke="#999" stroke-width="1"/>
        <text x="60" y="15" text-anchor="middle" font-size="8" fill="#666">南海诸岛</text>
        <g v-for="island in southChinaSeaIslands" :key="island.code">
          <path 
            v-for="(path, index) in island.paths"
            :key="`island-${island.code}-${index}`"
            :d="path"
            :class="['province-path', { selected: island.code === selectedProvince }]"
            @click="handleProvinceClick(island.code)"
          />
        </g>
      </g>
    </svg>
  </div>
</template>

<script>
import { ref, onMounted, computed } from 'vue'
import { getProvinceName, coordinatesToSVGPath, calculateGeoBounds, CHINA_BOUNDS } from '../utils/geoUtils.js'

export default {
  name: 'ChinaMap',
  props: {
    selectedProvince: {
      type: String,
      default: ''
    },
    isPrintMode: {
      type: Boolean,
      default: false
    }
  },
  emits: ['province-click'],
  setup(props, { emit }) {
    const loading = ref(true)
    const provinces = ref([])
    const southChinaSeaIslands = ref([])
    const globalBounds = ref(CHINA_BOUNDS)
    
    const viewBox = computed(() => {
      return '0 0 1000 800'
    })

    // 处理省份点击
    const handleProvinceClick = (provinceCode) => {
      emit('province-click', provinceCode)
    }

    // 加载中国地图数据（分段加载以避免卡顿）
    const loadChinaMap = async () => {
      try {
        loading.value = true
        
        // 分段加载省份数据
        const provinceList = [
          '110000', '120000', '130000', '140000', '150000',
          '210000', '220000', '230000', '310000', '320000',
          '330000', '340000', '350000', '360000', '370000',
          '410000', '420000', '430000', '440000', '450000',
          '460000', '500000', '510000', '520000', '530000',
          '540000', '610000', '620000', '630000', '640000',
          '650000', '710000', '810000', '820000'
        ]

        const loadedProvinces = []
        let allFeatures = []
        
        if (props.isPrintMode) {
          // 打印模式：一次性加载所有省份
          const allPromises = provinceList.map(async (code) => {
            try {
              const response = await fetch(`./geoJsonColl/province/${code}.json`)
              if (!response.ok) throw new Error(`Failed to load ${code}`)
              
              const data = await response.json()
              if (data.features) {
                allFeatures.push(...data.features)
              }
              
              return {
                code,
                name: getProvinceName(code),
                data,
                paths: []
              }
            } catch (error) {
              console.warn(`Failed to load province ${code}:`, error)
              return null
            }
          })
          
          const results = await Promise.all(allPromises)
          loadedProvinces.push(...results.filter(p => p !== null))
        } else {
          // 显示模式：分批加载，每次加载3个省份避免卡顿
          for (let i = 0; i < provinceList.length; i += 3) {
            const batch = provinceList.slice(i, i + 3)
            const batchPromises = batch.map(async (code) => {
              try {
                const response = await fetch(`./geoJsonColl/province/${code}.json`)
                if (!response.ok) throw new Error(`Failed to load ${code}`)
                
                const data = await response.json()
                if (data.features) {
                  allFeatures.push(...data.features)
                }
                
                return {
                  code,
                  name: getProvinceName(code),
                  data,
                  paths: []
                }
              } catch (error) {
                console.warn(`Failed to load province ${code}:`, error)
                return null
              }
            })
            
            const batchResults = await Promise.all(batchPromises)
            loadedProvinces.push(...batchResults.filter(p => p !== null))
            
            // 给UI一个更新的机会
            await new Promise(resolve => setTimeout(resolve, 100))
          }
        }

        // 计算全局边界
        if (allFeatures.length > 0) {
          const bounds = calculateGeoBounds({ features: allFeatures })
          if (bounds.minLon !== Infinity) {
            globalBounds.value = bounds
          }
        }

        // 为每个省份生成SVG路径
        loadedProvinces.forEach(province => {
          if (province && province.data) {
            province.paths = extractPaths(province.data, globalBounds.value)
          }
        })

        provinces.value = loadedProvinces.filter(p => p !== null)
        
        // 处理南海诸岛（放在小地图中）
        const southSeaProvinces = provinces.value.filter(p => 
          ['460000', '810000', '820000'].includes(p.code)
        )
        
        // 为南海诸岛创建单独的边界和路径
        if (southSeaProvinces.length > 0) {
          const southBounds = {
            minLon: 108, maxLon: 120,
            minLat: 15, maxLat: 25
          }
          
          southChinaSeaIslands.value = southSeaProvinces.map(p => ({
            ...p,
            paths: extractPaths(p.data, southBounds, 120, 150)
          }))
        }

        loading.value = false
      } catch (error) {
        console.error('Error loading China map:', error)
        loading.value = false
      }
    }

    // 从GeoJSON数据中提取路径
    const extractPaths = (geoData, bounds, width = 1000, height = 800) => {
      const paths = []
      
      if (geoData.features) {
        geoData.features.forEach(feature => {
          if (feature.geometry) {
            const coords = feature.geometry.coordinates
            const type = feature.geometry.type
            
            if (type === 'Polygon') {
              coords.forEach(ring => {
                const path = coordinatesToSVGPath(ring, bounds, width, height)
                if (path) paths.push(path)
              })
            } else if (type === 'MultiPolygon') {
              coords.forEach(polygon => {
                polygon.forEach(ring => {
                  const path = coordinatesToSVGPath(ring, bounds, width, height)
                  if (path) paths.push(path)
                })
              })
            }
          }
        })
      }
      
      return paths
    }

    onMounted(() => {
      loadChinaMap()
    })

    return {
      loading,
      provinces,
      southChinaSeaIslands,
      viewBox,
      handleProvinceClick
    }
  }
}
</script>

<style scoped>
.china-map-container {
  width: 100%;
  height: 100%;
  position: relative;
}

.south-china-sea-group {
  font-family: 'Microsoft YaHei', Arial, sans-serif;
}
</style>
