import type { Preview } from '@storybook/react-vite'
import { ConfigProvider, theme } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import '../src/style.css'

const preview: Preview = {
	tags: ['autodocs'],
	decorators: [
		Story => (
			<ConfigProvider locale={zhCN}>
				<div style={{ background: theme.getDesignToken().colorBgContainer, padding: theme.getDesignToken().paddingLG }}>
					<Story />
				</div>
			</ConfigProvider>
		)
	]
}

export default preview
