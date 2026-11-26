import type { Meta, StoryObj } from '@storybook/react-vite'
import { PasswordInput } from './index'

const meta = {
	title: '表单控件/PasswordInput',
	component: PasswordInput,
	parameters: {
		docs: {
			description: {
				component:
					'密码输入与生成。length 默认 8，必须是至少为 3 的整数；生成结果包含字母、数字和 !@# 符号。使用 Web Crypto 安全随机源，不可用时禁用生成，仍可手动输入。onChange 返回字符串，可直接置于 Form.Item 或使用内置 PasswordInput widget。长度应按业务安全策略设置。需要引入 antd-crud-kit/style.css。'
			}
		}
	}
} satisfies Meta<typeof PasswordInput>

export default meta

type Story = StoryObj<typeof meta>

export const Basic: Story = {
	name: '输入或生成密码',
	args: { length: 12, 'aria-label': '密码', style: { maxWidth: 360 } },
	parameters: {
		docs: {
			source: {
				type: 'code',
				language: 'tsx',
				code: `import { Form } from 'antd'
import { PasswordInput } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'

export default function PasswordField() {
  return (
    <Form layout='vertical'>
      <Form.Item name='password' label='密码' rules={[{ required: true, message: '请输入或生成密码' }]}>
        <PasswordInput length={12} />
      </Form.Item>
    </Form>
  )
}`
			}
		}
	}
}

export const Disabled: Story = {
	name: '禁用状态',
	args: { disabled: true, 'aria-label': '密码' }
}
