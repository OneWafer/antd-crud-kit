import type { InputRef } from 'antd'
import { Button, Input } from 'antd'
import type { ComponentProps } from 'react'
import { forwardRef, useState } from 'react'

export type PasswordInputProps = Omit<ComponentProps<typeof Input.Password>, 'value' | 'defaultValue' | 'onChange'> & {
	value?: string
	defaultValue?: string
	onChange?: (value: string) => void
	/** 生成密码的长度，默认 8，必须是至少为 3 的整数 */
	length?: number
}

function generatePassword(length: number) {
	const groups = ['ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', '0123456789', '!@#']
	const chars = groups.join('')
	const sample = new Uint32Array(1)
	const randomIndex = (max: number) => {
		// 拒绝超出整倍数的随机值，避免取模偏差
		const limit = Math.floor(0x1_0000_0000 / max) * max
		do {
			globalThis.crypto.getRandomValues(sample)
		} while (sample[0] >= limit)
		return sample[0] % max
	}
	const password = groups.map(group => group[randomIndex(group.length)])
	while (password.length < length) password.push(chars[randomIndex(chars.length)])
	for (let index = password.length - 1; index > 0; index--) {
		const swap = randomIndex(index + 1)
		;[password[index], password[swap]] = [password[swap], password[index]]
	}
	return password.join('')
}

export const PasswordInput = forwardRef<InputRef, PasswordInputProps>(function PasswordInput(
	{ value, defaultValue = '', onChange, length = 8, disabled, readOnly, ...props },
	ref
) {
	if (!Number.isSafeInteger(length) || length < 3) throw new RangeError('PasswordInput 的 length 必须是至少为 3 的整数')
	const [innerValue, setInnerValue] = useState(defaultValue)
	const canGenerate = typeof globalThis.crypto?.getRandomValues === 'function'
	const updateValue = (next: string) => {
		setInnerValue(next)
		onChange?.(next)
	}

	return (
		<div className='crud-kit-password-input'>
			<Input.Password
				placeholder='请输入密码'
				autoComplete='new-password'
				{...props}
				ref={ref}
				value={value ?? innerValue}
				disabled={disabled}
				readOnly={readOnly}
				onChange={event => updateValue(event.target.value)}
			/>
			<Button
				type='primary'
				htmlType='button'
				disabled={!canGenerate || readOnly ? true : disabled}
				title={canGenerate ? undefined : '密码生成需要支持 Web Crypto 的安全环境'}
				onClick={() => updateValue(generatePassword(length))}
			>
				生成
			</Button>
		</div>
	)
})
