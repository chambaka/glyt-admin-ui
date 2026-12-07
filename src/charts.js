import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip
} from 'chart.js'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

export const chartColors = {
  navy: '#062B4F',
  cyan: '#00A5E8',
  cyanDeep: '#0082C4',
  sea: '#1496C8',
  mist: '#7EB8D4',
  foam: '#B7D7E8',
  inkSoft: '#0A3F6E',
  ok: '#1B7A52',
  warn: '#B86A12',
  err: '#B42318'
}

export const palette = [
  chartColors.cyan,
  chartColors.navy,
  chartColors.sea,
  chartColors.inkSoft,
  chartColors.mist,
  chartColors.cyanDeep,
  chartColors.ok,
  chartColors.warn
]

export function moneyMinor(minor, currency = 'USD') {
  if (minor == null) return '—'
  const value = Number(minor) / 100
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'USD' }).format(value)
  } catch {
    return `${value.toFixed(2)} ${currency || ''}`.trim()
  }
}

export function lineOptions(title) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      title: { display: !!title, text: title, color: chartColors.navy, font: { weight: '700', size: 13 } }
    },
    scales: {
      x: {
        ticks: { color: '#5A738A', maxRotation: 0, autoSkip: true, maxTicksLimit: 8 },
        grid: { color: 'rgba(6,43,79,0.06)' }
      },
      y: {
        beginAtZero: true,
        ticks: { color: '#5A738A', precision: 0 },
        grid: { color: 'rgba(6,43,79,0.08)' }
      }
    }
  }
}

export function barOptions(title, horizontal = false) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: horizontal ? 'y' : 'x',
    plugins: {
      legend: { display: false },
      title: { display: !!title, text: title, color: chartColors.navy, font: { weight: '700', size: 13 } }
    },
    scales: {
      x: {
        beginAtZero: true,
        ticks: { color: '#5A738A', precision: 0 },
        grid: { color: 'rgba(6,43,79,0.06)' }
      },
      y: {
        beginAtZero: true,
        ticks: { color: '#5A738A', precision: 0 },
        grid: { color: 'rgba(6,43,79,0.08)' }
      }
    }
  }
}

export function doughnutOptions(title) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: '#5A738A', boxWidth: 12, font: { size: 11 } }
      },
      title: { display: !!title, text: title, color: chartColors.navy, font: { weight: '700', size: 13 } }
    }
  }
}
