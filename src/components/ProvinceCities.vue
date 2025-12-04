<template>
  <div class="cities-container">
    <div v-if="!isPrintMode" class="cities-title">下辖市区：</div>
    <div v-if="!isPrintMode && loading" class="loading">加载中...</div>
    <div v-else-if="!isPrintMode && cities.length === 0" class="no-cities">暂无数据</div>
    <div v-else-if="!isPrintMode" class="cities-list">
      <div 
        v-for="city in cities" 
        :key="city.code" 
        class="city-item"
        :class="{ 
          'selected': selectedCity && selectedCity.name === city.name 
        }"
        @mouseenter="handleCityHover(city.code)"
        @mouseleave="handleCityHover('')"
        @click="handleCityClick(city)"
      >
        {{ city.name }}
      </div>
    </div>
  </div>
</template>

<script>
import { ref, watch } from 'vue'

export default {
  name: 'ProvinceCities',
  props: {
    provinceCode: {
      type: String,
      default: ''
    },
    selectedCity: {
      type: Object,
      default: null
    }
  },
  emits: ['city-hover', 'city-click'],
  setup(props, { emit }) {
    const loading = ref(false)
    const cities = ref([])
    
    // 检测是否为打印模式
    const isPrintMode = ref(false)
    
    // 检查URL参数或媒体查询
    const checkPrintMode = () => {
      // 检查URL参数
      const urlParams = new URLSearchParams(window.location.search)
      const printParam = urlParams.get('print') === 'true'
      
      // 检查媒体查询
      const isMediaPrint = window.matchMedia && window.matchMedia('print').matches
      
      isPrintMode.value = printParam || isMediaPrint
    }
    
    // 初始化时检查
    checkPrintMode()
    
    // 监听URL变化
    window.addEventListener('popstate', checkPrintMode)
    
    // 监听媒体查询变化
    if (window.matchMedia) {
      const mediaQuery = window.matchMedia('print')
      mediaQuery.addListener(checkPrintMode)
    }

    // 省份代码到城市代码前缀的映射
    const getProvinceCityPrefix = (provinceCode) => {
      return provinceCode.substring(0, 2)
    }

    // 判断省份类型
    const getProvinceType = (provinceCode) => {
      // 直辖市
      const municipalities = ['110000', '120000', '310000', '500000']
      // 特别行政区
      const specialRegions = ['810000', '820000']
      
      if (municipalities.includes(provinceCode)) {
        return 'municipality' // 直辖市
      } else if (specialRegions.includes(provinceCode)) {
        return 'special' // 特别行政区
      } else {
        return 'province' // 省份
      }
    }

    // 加载城市数据
    const loadCities = async (provinceCode) => {
      if (!provinceCode) {
        cities.value = []
        return
      }

      try {
        loading.value = true
        cities.value = []

        const provinceType = getProvinceType(provinceCode)
        
        if (provinceType === 'municipality' || provinceType === 'special') {
          // 直辖市和特别行政区：显示区
          await loadDistrictsForMunicipality(provinceCode)
        } else {
          // 省份：显示市
          await loadCitiesForProvince(provinceCode)
        }

        loading.value = false
      } catch (error) {
        console.error('Error loading cities:', error)
        loading.value = false
        cities.value = []
      }
    }

    // 为省份加载市级数据（先从省级文件提取，再从城市文件补充）
    const loadCitiesForProvince = async (provinceCode) => {
      try {
        // 方法1：尝试从省级文件中提取市级信息
        const citiesFromProvince = await loadCitiesFromProvinceFile(provinceCode)
        if (citiesFromProvince.length > 0) {
          cities.value = citiesFromProvince
          return
        }

        // 方法2：如果省级文件没有市级信息，从城市文件中提取市级名称
        const citiesFromCityFiles = await loadCitiesFromCityFiles(provinceCode)
        cities.value = citiesFromCityFiles
      } catch (error) {
        console.error(`Error loading cities for province ${provinceCode}:`, error)
        cities.value = []
      }
    }

    // 从省级文件中提取市级信息（分段读取数据）
    const loadCitiesFromProvinceFile = async (provinceCode) => {
      try {
        const response = await fetch(`./geoJsonColl/province/${provinceCode}.json`)
        if (!response.ok) return []

        const data = await response.json()
        if (!data.features) return []

        const cities = new Set()
        const features = data.features
        
        // 特殊处理台湾省：台湾省级文件包含的是整个省的轮廓，不是县市数据
        // 对台湾使用预定义的县市列表
        if (provinceCode === '710000') {
          const taiwanCities = [
            '台北市', '新北市', '桃园市', '台中市', '台南市', '高雄市',
            '基隆市', '新竹市', '嘉义市', '新竹县', '苗栗县', '彰化县',
            '南投县', '云林县', '嘉义县', '屏东县', '宜兰县', '花莲县',
            '台东县', '澎湖县', '金门县', '连江县'
          ]
          
          return taiwanCities.map((name, index) => ({
            code: `${provinceCode}_${index}`,
            name: name
          }))
        }
        
        // 分段处理其他省份的features，每次处理5个，避免模型卡死
        for (let i = 0; i < features.length; i += 5) {
          const batch = features.slice(i, i + 5)
          
          batch.forEach(feature => {
            if (feature.properties) {
              // 尝试多种可能的属性名获取市级信息
              const possibleCityFields = [
                'name', 'NAME', 'NAME_CHN', 'adcode', 'ADCODE',
                'city', 'CITY', '市', 'prefecture', 'PREFECTURE',
                'adm2_zh', 'ADM2_ZH', 'adm2', 'ADM2',
                'NAME_2', 'name_2', 'CITY_NAME', 'city_name',
                '地级市', '市名', '城市', '区划名称'
              ]
              
              let cityName = null
              let adcode = null
              
              // 先获取行政区划代码
              if (feature.properties.adcode) {
                adcode = feature.properties.adcode.toString()
              }
              
              // 然后获取名称
              for (const field of possibleCityFields) {
                if (feature.properties[field] && feature.properties[field].trim()) {
                  cityName = feature.properties[field].trim()
                  break
                }
              }
              
              // 验证是否是有效的市级单位
              if (cityName && adcode) {
                // 检查行政区划代码：市级代码通常是6位，最后两位为00
                const isCity = adcode.length >= 4 && adcode.substr(-2) === '00' && 
                              adcode !== provinceCode && 
                              adcode.substr(0, 2) === provinceCode.substr(0, 2)
                
                if (isCity && (
                  cityName.includes('市') || cityName.includes('州') || 
                  cityName.includes('盟') || cityName.includes('地区') ||
                  cityName.includes('自治州') || cityName.includes('自治区')
                )) {
                  cities.add(cityName)
                }
              }
            }
          })
          
          // 给系统一个休息时间，避免卡死
          if (i + 5 < features.length) {
            await new Promise(resolve => setTimeout(resolve, 10))
          }
        }

        const cityList = Array.from(cities)
        console.log(`从省级文件提取到 ${provinceCode} 的 ${cityList.length} 个城市:`, cityList)
        
        if (cityList.length > 0) {
          return cityList.map((name, index) => ({
            code: `${provinceCode}_city_${index}`,
            name: name
          }))
        }
        
        return []
      } catch (error) {
        console.warn(`Failed to load province file for ${provinceCode}:`, error)
        return []
      }
    }

    // 从城市文件中提取市级名称（分段加载）
    const loadCitiesFromCityFiles = async (provinceCode) => {
      const prefix = getProvinceCityPrefix(provinceCode)
      const loadedCities = []
      
      // 分批加载，每次加载3个城市文件
      for (let batch = 0; batch < 15; batch++) {
        const batchCities = []
        const startIndex = batch * 3 + 1
        const endIndex = Math.min(startIndex + 2, 50) // 减少范围避免无效请求
        
        // 为当前批次生成城市代码
        for (let i = startIndex; i <= endIndex; i++) {
          const cityCode = `${prefix}${i.toString().padStart(2, '0')}00`
          batchCities.push(cityCode)
        }
        
        // 并发加载当前批次的城市文件
        const batchPromises = batchCities.map(async (cityCode) => {
          try {
            const response = await fetch(`./geoJsonColl/citys/${cityCode}.json`)
            if (response.ok) {
              const data = await response.json()
              if (data.features && data.features.length > 0) {
                // 从城市文件中推导市名（而不是使用区县名）
                const cityName = getCityNameFromCode(cityCode)
                
                // 确保获得的是市级名称
                if (cityName && (cityName.includes('市') || cityName.includes('州') || 
                               cityName.includes('盟') || cityName.includes('地区'))) {
                  return {
                    code: cityCode,
                    name: cityName
                  }
                }
              }
            }
          } catch (error) {
            // 文件不存在或加载失败，忽略
          }
          return null
        })
        
        // 等待当前批次完成
        const batchResults = await Promise.all(batchPromises)
        const validCities = batchResults.filter(city => city !== null)
        
        loadedCities.push(...validCities)
        
        // 给模型一个休息的机会，避免卡死
        if (batch < 14) {
          await new Promise(resolve => setTimeout(resolve, 30))
        }
        
        // 如果连续3个批次都没有找到数据，可能已经到了末尾
        if (validCities.length === 0 && batch > 3) {
          break
        }
      }
      
      return loadedCities
    }

    // 为直辖市加载区级数据（从province文件中读取，分段处理）
    const loadDistrictsForMunicipality = async (provinceCode) => {
      try {
        // 直接从省级文件加载区级数据
        const response = await fetch(`./geoJsonColl/province/${provinceCode}.json`)
        if (!response.ok) {
          console.warn(`Failed to load province file for ${provinceCode}`)
          cities.value = []
          return
        }
        
        const data = await response.json()
        if (!data.features || data.features.length === 0) {
          cities.value = []
          return
        }

        // 分段处理features，避免一次性处理太多数据
        const districts = []
        const features = data.features
        
        for (let i = 0; i < features.length; i += 5) {
          const batch = features.slice(i, i + 5)
          
          batch.forEach(feature => {
            if (feature.properties) {
              // 尝试多种可能的属性名获取区级信息
              const possibleDistrictFields = [
                'name', 'NAME', 'NAME_CHN', '区名', '县名',
                'adm3_zh', 'ADM3_ZH', 'adm3', 'ADM3',
                'NAME_3', 'name_3', 'DISTRICT_NAME', 'district_name',
                '区', '县', '市辖区'
              ]
              
              let districtName = null
              for (const field of possibleDistrictFields) {
                if (feature.properties[field]) {
                  districtName = feature.properties[field]
                  break
                }
              }
              
              if (districtName && !districts.some(d => d.name === districtName)) {
                districts.push({
                  code: `${provinceCode}_${districts.length}`,
                  name: districtName
                })
              }
            }
          })
          
          // 给系统一个休息时间
          if (i + 5 < features.length) {
            await new Promise(resolve => setTimeout(resolve, 15))
          }
        }

        cities.value = districts
      } catch (error) {
        console.error(`Error loading districts for ${provinceCode}:`, error)
        cities.value = []
      }
    }

    // 根据城市代码获取城市名称（备用方法 - 当省级文件无法提取完整数据时使用）
    const getCityNameFromCode = (cityCode) => {
      // 精简的主要城市映射表，主要作为备用方案
      const cityNameMap = {
        // 主要省份的重点城市（优先从省级文件获取完整数据）
        '130100': '石家庄市', '130200': '唐山市', '130300': '秦皇岛市',
        '140100': '太原市', '140200': '大同市', '140700': '晋中市',
        '320100': '南京市', '320200': '无锡市', '320500': '苏州市',
        '330100': '杭州市', '330200': '宁波市', '330300': '温州市',
        '360100': '南昌市', '360400': '九江市', '360700': '赣州市',
        '370100': '济南市', '370200': '青岛市', '370600': '烟台市'
      }
      
      return cityNameMap[cityCode] || `${cityCode}市`
    }

    // 处理城市hover
    const handleCityHover = (cityCode) => {
      emit('city-hover', cityCode)
    }

    // 处理城市点击
    const handleCityClick = (city) => {
      emit('city-click', city)
    }

    // 监听省份代码变化
    watch(() => props.provinceCode, (newCode) => {
      loadCities(newCode)
    }, { immediate: true })

    return {
      loading,
      cities,
      isPrintMode,
      handleCityHover,
      handleCityClick
    }
  }
}
</script>

<style scoped>
.cities-container {
  font-size: 12px;
  margin-top: 10px;
}

.cities-title {
  font-weight: bold;
  margin-bottom: 8px;
  color: #333;
}

.cities-list {
  max-height: 200px;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
  grid-gap: 4px 8px;
  padding: 4px;
}

.city-item {
  padding: 3px 6px;
  color: #666;
  font-size: 12px;
  line-height: 1.3;
  cursor: pointer;
  border-radius: 3px;
  transition: all 0.2s ease;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.city-item:hover {
  background-color: #e3f2fd;
  color: #1976d2;
  font-weight: 500;
}

.city-item.selected {
  background-color: #ff6b6b;
  color: white;
  font-weight: 600;
}

.city-item.selected:hover {
  background-color: #ff5252;
  color: white;
}

.loading, .no-cities {
  color: #999;
  font-style: italic;
  font-size: 11px;
}

/* 打印样式 */
@media print {
  .cities-title {
    display: none;
  }
  
  .cities-list {
    display: none;
  }
  
  .loading, .no-cities {
    display: none;
  }
}
</style>
