// Все карты. Порядок — как в меню.
import bunker from './bunker.js'
import yard from './yard.js'
import port from './port.js'
import warehouse from './warehouse.js'
import village from './village.js'
import office from './office.js'
import construction from './construction.js'
import metro from './metro.js'
import factory from './factory.js'
import rooftops from './rooftops.js'

export const MAPS = [bunker, yard, port, warehouse, village, office, construction, metro, factory, rooftops]
export const mapById = id => MAPS.find(m => m.id === id) || MAPS[0]
