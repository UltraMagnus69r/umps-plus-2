import assert from 'node:assert/strict'
import ts from 'typescript'
import {readFileSync} from 'node:fs'
const source=readFileSync('src/services/cardStyles.ts','utf8')
const js=ts.transpile(source,{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022})
const {selectStyle,groups}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'))
const protectedFields=['name','secondaryName','manaCost','typeLine','cardText','power','toughness','rarity','flavorText','filename','artImage','artZoom','artOffsetX','artOffsetY','layout','colorIdentity','setIconImage','watermarkPath','customWatermarkDataUrl','artist','set','collector_number','pairedFace','startingLoyalty','planeswalkerAbilities','sagaStageTexts','preparedSpellText','printBackImage','unknown']
const sourceCard=Object.fromEntries(protectedFields.map(key=>[key,'source']))
const destination=Object.fromEntries(protectedFields.map(key=>[key,'destination']))
Object.assign(sourceCard,{nameTypography:{color:'#123456'},innerBorderOpacity:0,rulesPanelTransparent:false})
const style=selectStyle(sourceCard,groups)
assert.deepEqual({...destination,...style},{...destination,nameTypography:{color:'#123456'},innerBorderOpacity:0,rulesPanelTransparent:false})
sourceCard.nameTypography.color='changed'
assert.deepEqual(selectStyle(style,['Typography']),{nameTypography:{color:'#123456'}})
assert.deepEqual(selectStyle(style,['Panels']),{rulesPanelTransparent:false})
assert.deepEqual(selectStyle(style,['Borders']),{innerBorderOpacity:0})
assert.deepEqual(selectStyle(style,[]),{})
console.log('Style groups, snapshot isolation and content protection passed')
