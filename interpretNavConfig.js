/**
 * Интерпретатор навигационных конфигов
 *  * 
 * @param {Object} config - Конфигурация навигации
 * @param {Array} config.pathRules - Список правил карты
 * @param {Array} [config.processors] - Глобальный набор обработчиков
 * @param {string} config.errorPath - Путь для ошибок
 * @param {string} inputPath - Входной путь для интерпретации
 * @returns {Promise<string>} - Результирующий путь
 */
module.exports = async function solution(config, inputPath) {
    try {
      if (!config || !config.pathRules) {
        return config && config.errorPath ? config.errorPath : '/error';
      }
      
      /**
       * Парсинг шаблона pattern на сегменты
       * @param {string} pattern - Шаблон пути
       * @returns {Array} - Массив сегментов
       */
      function parsePattern(pattern) {
        var segments = [];
        if (!pattern) return segments;
        
        var regex = /([^\/\[\]]+)|\[([A-Za-z0-9_-]+)(\?)?(~)?\]/g;
        var match;
        
        while ((match = regex.exec(pattern)) !== null) {
          if (match[1]) {
            segments.push({ type: 'fixed', value: match[1] });
          } else if (match[2]) {
            segments.push({
              type: 'param',
              name: match[2],
              optional: match[3] === '?',
              caseInsensitive: match[4] === '~'
            });
          }
        }
        return segments;
      }
      
      /**
       * Сопоставление пути с шаблоном
       * @param {Array} patternSegments - Сегменты шаблона
       * @param {Array} pathSegments - Сегменты пути
       * @returns {Object|null} - Объект параметров или null
       */
      function matchPath(patternSegments, pathSegments) {
        if (!patternSegments || !pathSegments) return null;
        
        var params = {};
        var pIdx = 0, sIdx = 0;
        
        while (pIdx < patternSegments.length) {
          var pSeg = patternSegments[pIdx];
          var sSeg = pathSegments[sIdx];
          
          if (pSeg.type === 'fixed') {
            if (sSeg !== pSeg.value) return null;
            pIdx++;
            sIdx++;
          } else if (pSeg.type === 'param') {
            if (sSeg === undefined || sSeg === null || sSeg === '') {
              if (pSeg.optional) {
                pIdx++;
                continue;
              }
              return null;
            }
            var value = String(sSeg);
            if (pSeg.caseInsensitive) value = value.toLowerCase();
            if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
            params[pSeg.name] = value;
            pIdx++;
            sIdx++;
          }
        }
        
        if (sIdx < pathSegments.length) return null;
        return params;
      }
      
      /**
       * Подстановка параметров в шаблон
       * @param {string} template - Шаблон с {param}
       * @param {Object} params - Параметры для подстановки
       * @returns {string} - Шаблон с подставленными значениями
       */
      function substitute(template, params) {
        if (!template) return '';
        if (!params) return template;
        return String(template).replace(/\{([A-Za-z0-9_-]+)\}/g, function(_, name) {
          return params[name] !== undefined ? String(params[name]) : _;
        });
      }
      
      var currentPath = inputPath || '';
      if (typeof currentPath === 'string') {
        currentPath = currentPath.replace(/^\/+|\/+$/g, '');
      }
      
      var visited = {};
      var MAX_ITERATIONS = 100;
      
      for (var iter = 0; iter < MAX_ITERATIONS; iter++) {
        var segments = currentPath ? String(currentPath).split('/').filter(function(s) { return s !== ''; }) : [];
        var matchedRule = null;
        var matchedParams = null;
        
        for (var i = 0; i < config.pathRules.length; i++) {
          var rule = config.pathRules[i];
          if (!rule || !rule.pattern) continue;
          
          var patternSegments = parsePattern(rule.pattern);
          var params = matchPath(patternSegments, segments);
          
          if (params !== null) {
            matchedRule = rule;
            matchedParams = params;
            break;
          }
        }
        
        if (!matchedRule) return config.errorPath || '/error';
        
        // Redirect
        if (matchedRule.redirect != null) {
          var newPath = substitute(matchedRule.redirect, matchedParams);
          if (visited[newPath]) return config.errorPath || '/error';
          visited[currentPath] = true;
          currentPath = newPath;
          continue;
        }
        
        // Processors
        var ruleProcs = matchedRule.processors || [];
        var globalProcs = config.processors || [];
        var allProcs = ruleProcs.concat(globalProcs);
        
        var processorChangedPath = false;
        var newPath = currentPath;
        
        if (allProcs.length > 0) {
          for (var j = 0; j < allProcs.length; j++) {
            var proc = allProcs[j];
            if (typeof proc === 'function') {
              try {
                var res = await Promise.resolve(proc(newPath, matchedParams));
                if (typeof res === 'string') {
                  newPath = res;
                  processorChangedPath = true;
                }
              } catch (e) {}
            }
          }
        }
        
        if (processorChangedPath && newPath !== currentPath) {
          if (visited[newPath]) return config.errorPath || '/error';
          visited[currentPath] = true;
          currentPath = newPath;
          continue;
        }
        
        // Destination
        if (matchedRule.destination != null) {
          return substitute(matchedRule.destination, matchedParams);
        }
        
        return config.errorPath || '/error';
      }
      
      return config.errorPath || '/error';
      
    } catch (e) {
      return config && config.errorPath ? config.errorPath : '/error';
    }
  };