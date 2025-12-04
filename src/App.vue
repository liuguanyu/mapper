<template>
  <div id="app">
    <!-- 控制面板（打印模式下隐藏） -->
    <div v-if="!isPrintMode" class="controls">
      <select v-model="selectedProvinceCode" @change="onProvinceChange" class="province-select">
        <option value="">请选择省份</option>
        <option v-for="province in provinces" :key="province.code" :value="province.code">
          {{ province.name }}
        </option>
      </select>
      <button @click="printPage" class="print-btn">打印</button>
    </div>

    <!-- 显示模式：单个省份 -->
    <div v-if="!isPrintMode" class="container">
      <!-- 上部：地图区域 -->
      <div class="maps-section">
        <!-- 左侧：中国地图 -->
        <div class="china-map">
          <ChinaMap 
            :selectedProvince="selectedProvinceCode"
            @province-click="onProvinceClick"
            @city-highlight="onCityHighlight"
            :isPrintMode="false"
          />
        </div>

        <!-- 右侧：省份地图 -->
        <div class="province-map">
          <ProvinceMap 
            :provinceCode="selectedProvinceCode"
            :highlightedCity="highlightedCity"
            v-if="selectedProvinceCode"
          />
          <div v-else class="loading">
            请选择省份查看详细地图
          </div>
        </div>
      </div>

      <!-- 下部：省份信息 -->
      <div class="info-section">
        <div v-if="selectedProvince">
          <div class="province-name">{{ selectedProvince.name }}</div>
          <ProvinceCities 
            :provinceCode="selectedProvinceCode" 
            :selectedCity="selectedCity"
            @city-hover="onCityHover"
            @city-click="onCityClick"
          />
        </div>
        <div v-else class="info-placeholder">
          请选择省份查看详细信息
        </div>
      </div>
    </div>

    <!-- 打印模式：所有省份网格布局 -->
    <div v-else class="print-container">
      <div v-for="province in provinces" :key="province.code" class="print-item">
        <div class="print-layout">
          <!-- 地图区域 -->
          <div class="print-maps-section">
            <div class="china-map-print">
              <ChinaMap 
                :selected-province="province.code" 
                @province-click="handleProvinceClick"
              />
            </div>
            <div class="province-map-print">
              <ProvinceMap 
                :province-code="province.code" 
              />
            </div>
          </div>
          
          <!-- 省名三角形标签（右上角） -->
          <div class="province-tag">
            <div class="province-tag-content">{{ province.name }}</div>
          </div>
          
          <!-- 城市信息区域（打印时隐藏） -->
          <div class="print-info-section">
            <ProvinceCities 
              :province-code="province.code" 
              :selected-city="selectedCity"
              @city-hover="handleCityHover"
              @city-click="handleCityClick"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted } from 'vue'
import ChinaMap from './components/ChinaMap.vue'
import ProvinceMap from './components/ProvinceMap.vue'
import ProvinceCities from './components/ProvinceCities.vue'

export default {
  name: 'App',
  components: {
    ChinaMap,
    ProvinceMap,
    ProvinceCities
  },
  setup() {
    const selectedProvinceCode = ref('')
    const highlightedCity = ref('')
    const selectedCity = ref(null)
    
    // 检查是否是打印模式
    const isPrintMode = computed(() => {
      const urlParams = new URLSearchParams(window.location.search)
      return urlParams.get('print') === 'true'
    })
    
    // 省份列表
    const provinces = ref([
      { code: '110000', name: '北京市' },
      { code: '120000', name: '天津市' },
      { code: '130000', name: '河北省' },
      { code: '140000', name: '山西省' },
      { code: '150000', name: '内蒙古自治区' },
      { code: '210000', name: '辽宁省' },
      { code: '220000', name: '吉林省' },
      { code: '230000', name: '黑龙江省' },
      { code: '310000', name: '上海市' },
      { code: '320000', name: '江苏省' },
      { code: '330000', name: '浙江省' },
      { code: '340000', name: '安徽省' },
      { code: '350000', name: '福建省' },
      { code: '360000', name: '江西省' },
      { code: '370000', name: '山东省' },
      { code: '410000', name: '河南省' },
      { code: '420000', name: '湖北省' },
      { code: '430000', name: '湖南省' },
      { code: '440000', name: '广东省' },
      { code: '450000', name: '广西壮族自治区' },
      { code: '460000', name: '海南省' },
      { code: '500000', name: '重庆市' },
      { code: '510000', name: '四川省' },
      { code: '520000', name: '贵州省' },
      { code: '530000', name: '云南省' },
      { code: '540000', name: '西藏自治区' },
      { code: '610000', name: '陕西省' },
      { code: '620000', name: '甘肃省' },
      { code: '630000', name: '青海省' },
      { code: '640000', name: '宁夏回族自治区' },
      { code: '650000', name: '新疆维吾尔自治区' },
      { code: '710000', name: '台湾省' },
      { code: '810000', name: '香港特别行政区' },
      { code: '820000', name: '澳门特别行政区' }
    ])

    // 计算当前选中省份
    const selectedProvince = computed(() => {
      return provinces.value.find(p => p.code === selectedProvinceCode.value)
    })

    // 省份选择变化
    const onProvinceChange = () => {
      // 选择变化时的处理逻辑
    }

    // 地图点击省份
    const onProvinceClick = (provinceCode) => {
      selectedProvinceCode.value = provinceCode
    }

    // 城市hover事件
    const onCityHover = (cityCode) => {
      highlightedCity.value = cityCode
    }

    // 城市高亮事件
    const onCityHighlight = (cityCode) => {
      highlightedCity.value = cityCode
    }

    // 城市点击事件
    const onCityClick = (city) => {
      selectedCity.value = city
      // 设置高亮城市以便在省级地图上显示
      highlightedCity.value = city.name
      console.log('选中城市:', city)
    }

    // 打印页面
    const printPage = () => {
      // 跳转到打印页面
      window.open(`${window.location.pathname}?print=true`, '_blank')
    }

    onMounted(() => {
      // 默认选择第一个省份
      if (provinces.value.length > 0 && !isPrintMode.value) {
        selectedProvinceCode.value = provinces.value[0].code
      }
    })

    return {
      selectedProvinceCode,
      provinces,
      selectedProvince,
      highlightedCity,
      selectedCity,
      isPrintMode,
      onProvinceChange,
      onProvinceClick,
      onCityHover,
      onCityHighlight,
      onCityClick,
      printPage
    }
  }
}
</script>
