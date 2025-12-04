<template>
  <div class="province-map-container">
    <div v-if="loading" class="loading">加载省份地图...</div>
    <svg v-else class="svg-map" :viewBox="viewBox">
      <g v-for="(feature, index) in features" :key="index">
        <path 
          v-for="(path, pathIndex) in feature.paths"
          :key="`feature-${index}-${pathIndex}`"
          :d="path"
          :class="[
            'province-detail-path', 
            feature.type,
            { 'highlighted': isFeatureHighlighted(feature) }
          ]"
          :title="feature.name"
        />
      </g>
    </svg>
  </div>
</template>

<script>
import { ref, watch, computed } from 'vue'
import { coordinatesToSVGPath, calculateGeoBounds, projectToSVG } from '../utils/geoUtils.js'

export default {
  name: 'ProvinceMap',
  props: {
    provinceCode: {
      type: String,
      required: true
    },
    highlightedCity: {
      type: String,
      default: ''
    }
  },
  setup(props) {
    const loading = ref(false)
    const provinceData = ref(null)
    const features = ref([])
    const provinceBounds = ref(null)
    
    const viewBox = computed(() => {
      if (!provinceBounds.value) return '0 0 1000 800'
      
      const { minLon, maxLon, minLat, maxLat } = provinceBounds.value
      const width = 1000
      const height = 800
      const padding = 50
      
      return `${-padding} ${-padding} ${width + 2 * padding} ${height + 2 * padding}`
    })

    // 加载省份数据
    const loadProvinceData = async (code) => {
      if (!code) return
      
      try {
        loading.value = true
        
        const response = await fetch(`./geoJsonColl/province/${code}.json`)
        if (!response.ok) throw new Error(`Failed to load province ${code}`)
        
        const data = await response.json()
        provinceData.value = data
        
        // 计算省份边界
        const bounds = calculateGeoBounds(data)
        if (bounds && bounds.minLon !== Infinity) {
          provinceBounds.value = bounds
        }
        
        // 处理特征数据
        const processedFeatures = []
        
        if (data.features && provinceBounds.value) {
          data.features.forEach((feature, index) => {
            const featureData = {
              name: feature.properties?.name || `区域${index + 1}`,
              type: getFeatureType(feature),
              paths: extractPaths(feature, provinceBounds.value),
              properties: feature.properties || {}
            }
            processedFeatures.push(featureData)
          })
        }
        
        features.value = processedFeatures
        loading.value = false
      } catch (error) {
        console.error('Error loading province data:', error)
        loading.value = false
        features.value = []
      }
    }

    // 获取特征类型
    const getFeatureType = (feature) => {
      if (!feature.properties) return 'default'
      
      const level = feature.properties.level
      const name = feature.properties.name || ''
      
      if (level === 'district' || name.includes('区')) return 'district'
      if (level === 'city' || name.includes('市')) return 'city'
      if (level === 'county' || name.includes('县')) return 'county'
      
      return 'default'
    }

    // 从单个feature中提取路径
    const extractPaths = (feature, bounds) => {
      const paths = []
      
      if (feature.geometry) {
        const coords = feature.geometry.coordinates
        const type = feature.geometry.type
        
        if (type === 'Polygon') {
          coords.forEach(ring => {
            const path = coordinatesToSVGPath(ring, bounds, 1000, 800)
            if (path) paths.push(path)
          })
        } else if (type === 'MultiPolygon') {
          coords.forEach(polygon => {
            polygon.forEach(ring => {
              const path = coordinatesToSVGPath(ring, bounds, 1000, 800)
              if (path) paths.push(path)
            })
          })
        }
      }
      
      return paths
    }

    // 判断特征是否应该高亮
    const isFeatureHighlighted = (feature) => {
      if (!props.highlightedCity || !feature.name) return false
      
      // 直接名称匹配
      if (feature.name === props.highlightedCity) return true
      
      // 模糊匹配：去掉后缀再比较
      const cleanFeatureName = feature.name.replace(/(市|区|县|州|盟|地区)$/, '')
      const cleanHighlightedName = props.highlightedCity.replace(/(市|区|县|州|盟|地区)$/, '')
      
      if (cleanFeatureName === cleanHighlightedName) return true
      
      // 包含匹配：检查城市名是否包含在特征名中
      if (feature.name.includes(props.highlightedCity) || props.highlightedCity.includes(feature.name)) return true
      
      return false
    }

    // 监听省份代码变化
    watch(() => props.provinceCode, (newCode) => {
      if (newCode) {
        loadProvinceData(newCode)
      }
    }, { immediate: true })

    return {
      loading,
      features,
      viewBox,
      isFeatureHighlighted
    }
  }
}
</script>

<style scoped>
.province-map-container {
  width: 100%;
  height: 100%;
  position: relative;
}

.province-detail-path {
  fill: #f0f0f0;
  stroke: #999;
  stroke-width: 0.5;
  transition: fill 0.2s;
}

.province-detail-path:hover {
  fill: #e0e0e0;
}

.province-detail-path.district {
  fill: #e8f4f8;
  stroke: #2196F3;
}

.province-detail-path.city {
  fill: #f3e5f5;
  stroke: #9C27B0;
}

.province-detail-path.county {
  fill: #e8f5e8;
  stroke: #4CAF50;
}

.province-detail-path.highlighted {
  fill: #ff6b6b !important;
  stroke: #ff0000 !important;
  stroke-width: 2 !important;
}
</style>
