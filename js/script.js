(function() {
  'use strict';

  // Loose plates. count = number of plates of that size (each dumbbell uses two, one per side).
  const weights = [
    { weight: 2.5, name: '2,5 kg', count: 4 },
    { weight: 1.5, name: '1,5 kg', count: 4 },
    { weight: 1.25, name: '1,25 kg', count: 4 },
    { weight: 1.0, name: '1 kg', count: 4 },
    { weight: 0.5, name: '0,5 kg', count: 4 }
  ];
  // Bars. count = number of handles of that type (each dumbbell uses one).
  const bars = [
    { name: 'svart', weight: 1.6, fixed: false, count: 2 },
    { name: 'silver', weight: 1.8, fixed: false, count: 2 },
    { name: 'fast - 2 kg', weight: 2.0, fixed: true, count: 2 },
    { name: 'fast - 3 kg', weight: 3.0, fixed: true, count: 2 },
    { name: 'fast - 6 kg', weight: 6.0, fixed: true, count: 2 }
  ];

  // Some useful elements and stuff
  const the_select = document.querySelector('#all_bars'),
    recipe_div = document.querySelector('#weight_combo_all'),
    total_div = document.querySelector('#total'),
    closest_div = document.querySelector('#closest'),
    input_div = document.querySelector('#input_feedback'),
    custom_input = document.querySelector('#custom_input'),
    unit_radio_lbs = document.querySelector('#unit-radio-one'),
    all_radios = document.querySelectorAll('.switch input[type="radio"]'),
    bar_radios = document.querySelectorAll('.bar_switch'),
    unit_radios = document.querySelectorAll('.unit_switch'),
    count_radios = document.querySelectorAll('.count_switch'),
    weight_selects = document.querySelectorAll('.weight_select'),
    unit_label = document.querySelector('#unit_label'),
    save_button = document.querySelector('#save_combo'),
    reset_button = document.querySelector('#reset');

  // Most plates that fit on one side of a bar.
  const MAX_PLATES_PER_SIDE = 5;

  // Every way to load one side of a bar: 0, 1 or 2 plates of each size (as many as the inventory allows for one
  // dumbbell), 1 to MAX_PLATES_PER_SIDE plates in all. A side is a list of plate weights, heaviest first.
  const getSideLoads = function() {
    const loads = [];
    const build = function(index, load) {
      if (index == weights.length) {
        if (load.length > 0) {
          loads.push(load);
        }
        return;
      }
      const plate = weights[index],
        max_per_side = Math.floor(plate.count / 2);
      for (let n = 0; n <= max_per_side && load.length + n <= MAX_PLATES_PER_SIDE; n++) {
        build(index + 1, load.concat(Array(n).fill(plate.weight)));
      }
    };
    build(0, []);
    return loads;
  };

  // All dumbbells that can be built: { bar, total (kg), fixed, plates (one side) }.
  let all_combos = [];

  const populateCombosArray = function() {
    const loads = getSideLoads();
    all_combos = [];

    bars.forEach(bar => {
      if (bar.fixed) {
        all_combos.push({ bar: bar.name, total: bar.weight, fixed: true, plates: [] });
      } else {
        loads.forEach(load => {
          const total = bar.weight + 2 * load.reduce((sum, weight) => sum + weight, 0);
          all_combos.push({ bar: bar.name, total: Math.round(total * 100) / 100, fixed: false, plates: load });
        });
      }
    });

    // Sort by weight. On equal weight: fewest plates first, then the one with the heaviest plate.
    all_combos.sort((a, b) =>
      a.total - b.total ||
      a.plates.length - b.plates.length ||
      (b.plates[0] || 0) - (a.plates[0] || 0)
    );
  };

  // One function for all radios
  const getRadio = function(radios) {
    for (let radio of radios) {
      if (radio.checked) return radio.value;
    }
  };

  // Number of dumbbells to build: 2 (a pair) or 1.
  const getDumbbellCount = function() {
    return Number(getRadio(count_radios)) || 1;
  };

  // How many handles and plates the saved combos already use.
  const getUsage = function() {
    const usage = { bars: {}, plates: {} };
    document.querySelectorAll('#saved_combos .weight_combo').forEach(saved => {
      const dumbbells = Number(saved.dataset.dumbbells || 1);
      usage.bars[saved.dataset.bar] = (usage.bars[saved.dataset.bar] || 0) + dumbbells;
      JSON.parse(saved.dataset.recipe || '[]').forEach(weight => {
        usage.plates[weight] = (usage.plates[weight] || 0) + 2 * dumbbells;
      });
    });
    return usage;
  };

  const NO_USAGE = { bars: {}, plates: {} };

  // Can this combo be built (dumbbells times) with what is left after usage?
  const canBuild = function(combo, usage, dumbbells) {
    const bar = bars.find(item => item.name === combo.bar);
    if (!bar || (usage.bars[bar.name] || 0) + dumbbells > bar.count) return false;

    const per_side = {};
    combo.plates.forEach(weight => {
      per_side[weight] = (per_side[weight] || 0) + 1;
    });

    return Object.keys(per_side).every(weight => {
      const plate_data = weights.find(item => String(item.weight) === weight);
      return plate_data && (usage.plates[weight] || 0) + 2 * per_side[weight] * dumbbells <= plate_data.count;
    });
  };

  // Function that generates the select(s). One row per bar and weight: the variant with fewest plates that can
  // still be built. Rows that are taken by saved combos stay listed but disabled, so it is clear that they exist
  // but are used by a saved choice. Combos that need more plates than a pair can get are left out in pair mode.
  const renderSelects = function() {
    populateCombosArray();

    for (let select of weight_selects) {
      while (select.options.length) {
        select.remove(0);
      }

      const unit = getRadio(unit_radios),
        bar = getRadio(bar_radios),
        dumbbells = getDumbbellCount(),
        usage = getUsage(),
        rows = new Map();

      all_combos.forEach(combo => {
        if (!canBuild(combo, NO_USAGE, dumbbells)) return;

        const key = combo.bar + '|' + combo.total,
          free = canBuild(combo, usage, dumbbells),
          row = rows.get(key);

        if (!row || (free && !row.free)) {
          rows.set(key, { combo, free });
        }
      });

      let enabledCount = 0,
        i = 0;

      rows.forEach(({ combo, free }) => {
        const option = new Option(),
          recipe = combo.plates.map(String);
        option.dataset.kg = combo.total;
        option.dataset.lbs = (combo.total * 2.20462262).toFixed(1);
        option.dataset.bar = combo.bar;
        option.dataset.id = i;
        i += 1;

        if (recipe.length > 0) {
          option.dataset.recipe = JSON.stringify(recipe);
          option.text = (option.dataset[unit] + ' ' + unit + ' (' + combo.bar + ' + ' + recipe.join(' + ') + ')').replace(/\./g, ',');
        } else {
          option.text = (option.dataset[unit] + ' ' + unit + ' (' + combo.bar + ')').replace(/\./g, ',');
          option.dataset.fixed = true;
        }

        option.disabled = (bar != 'alla' && combo.bar != bar) || !free;
        if (!option.disabled) {
          enabledCount += 1;
        }

        select.add(option);
      });

      const preset = new Option('Välj önskad vikt i ' + unit, 0, true, true);

      if (enabledCount == 0) {
        preset.text = 'Inga hantlar lediga';
        preset.disabled = true;
      }

      preset.dataset.id = '-1';
      preset.dataset.kg = '0';
      preset.dataset.lbs = '0';
      preset.dataset.bar = '0';
      preset.dataset.recipe = '["0"]';
      select.add(preset, select[0]);
    }
    custom_input.focus();
  };

  // --- Dumbbell symbol (SVG) ---
  const SVG_NS = 'http://www.w3.org/2000/svg';

  // Plate size in the symbol: [width, height]. Heights differ clearly so the stack is readable.
  const PLATE_SIZES = {
    '2.5': [7, 40],
    '1.5': [6, 34],
    '1.25': [6, 29],
    '1': [5, 24],
    '0.5': [4, 19]
  };
  // Fixed dumbbell heads: [width, height] per kg.
  const FIXED_HEADS = {
    '2': [11, 22],
    '3': [13, 27],
    '6': [17, 34]
  };

  const svgEl = function(name, attrs) {
    const el = document.createElementNS(SVG_NS, name);
    for (const key in attrs) {
      el.setAttribute(key, attrs[key]);
    }
    return el;
  };

  // Draws one dumbbell, seen from the side. Largest plate innermost, sleeve length fixed so an empty sleeve shows.
  const createDumbbellSymbol = function(bar_name, recipe, kg) {
    const fixed = bar_name.startsWith('fast'),
      height = 44,
      mid = height / 2,
      grip = 44,
      collar = 3,
      sleeve = 44,
      gap = 1.5,
      width = grip + 2 * (collar + sleeve) + 4,
      center = width / 2;

    const svg = svgEl('svg', {
      viewBox: `0 0 ${width} ${height}`,
      width: width,
      height: height,
      class: `dumbbell ${fixed ? 'fixed' : bar_name}`,
      role: 'img'
    });

    if (fixed) {
      const [head_w, head_h] = FIXED_HEADS[String(kg)] || FIXED_HEADS['2'],
        inner = grip / 2 + 4;
      svg.setAttribute('viewBox', `${center - inner - head_w - 2} 0 ${2 * (inner + head_w + 2)} ${height}`);
      svg.setAttribute('width', 2 * (inner + head_w + 2));
      svg.appendChild(svgEl('rect', { class: 'db-handle', x: center - inner, y: mid - 3, width: 2 * inner, height: 6, rx: 2 }));
      [center - inner - head_w, center + inner].forEach(x => {
        svg.appendChild(svgEl('rect', { class: 'db-head', x: x, y: mid - head_h / 2, width: head_w, height: head_h, rx: 3 }));
      });
      svg.setAttribute('aria-label', `Fast hantel, ${String(kg).replace('.', ',')} kg`);
      return svg;
    }

    // Bar: grip plus sleeves, drawn as one rod, with an inner collar on each side.
    svg.appendChild(svgEl('rect', { class: 'db-handle', x: 2, y: mid - 3, width: width - 4, height: 6, rx: 2 }));
    [center - grip / 2 - collar, center + grip / 2].forEach(x => {
      svg.appendChild(svgEl('rect', { class: 'db-collar', x: x, y: mid - 7, width: collar, height: 14, rx: 1 }));
    });

    const sorted = recipe.slice().sort((a, b) => Number(b) - Number(a));
    [-1, 1].forEach(side => {
      let offset = grip / 2 + collar + gap;
      sorted.forEach(weight => {
        const [w, h] = PLATE_SIZES[weight] || [5, 24],
          x = side > 0 ? center + offset : center - offset - w;
        svg.appendChild(svgEl('rect', { class: 'db-plate', x: x, y: mid - h / 2, width: w, height: h, rx: 1.5 }));
        offset += w + gap;
      });
    });

    const plates = sorted.length == 1 ? '1 skiva' : `${sorted.length} skivor`;
    svg.setAttribute('aria-label', `Hantel ${bar_name}, ${plates} per sida: ${sorted.join(' + ').replace(/\./g, ',')} kg`);
    return svg;
  };

  // Function to generate html for the selected option. Still handles the display of the total, for now.
  const createCombinationHtml = function(input) {
    let total_lbs, total_kg, set_title;
    const dumbbells = getDumbbellCount();
    if (input.dataset.id != -1) {
      total_lbs = input.dataset.lbs;
      total_kg = input.dataset.kg;
      set_title = document.createTextNode(`${total_lbs.replace('.', ',')} lbs / ${total_kg.replace('.', ',')} kg`);
    }

    const combo_wrapper = document.createElement('div'),
      bar_span = document.createElement('span'),
      bar_value = document.createTextNode(input.dataset.bar),
      set_span = document.createElement('span'),
      set_title_wrapper = document.createElement('div'),
      recipe_line = document.createElement('div'),
      recipe = input.dataset.recipe && input.dataset.id != -1 ? JSON.parse(input.dataset.recipe) : [];

    while (total_div.firstChild) {
      total_div.firstChild.remove();
    }

    // Add the bar element, unless the first option is chosen
    if (input.dataset.bar != '' && input.dataset.id != -1) {
      combo_wrapper.classList.add('weight_combo', 'border');
      combo_wrapper.dataset.bar = input.dataset.bar;
      combo_wrapper.dataset.recipe = JSON.stringify(recipe);
      combo_wrapper.dataset.dumbbells = dumbbells;
      set_span.classList.add('set-title');
      set_span.appendChild(set_title);
      set_title_wrapper.classList.add('set-title-wrapper');
      set_title_wrapper.appendChild(set_span);
      combo_wrapper.appendChild(set_title_wrapper);
      bar_span.appendChild(bar_value);
      bar_span.classList.add('bar', input.dataset.bar.replace(/\s-.*/, ''), input.dataset.bar.replace(/.*\s-\s|\s/g, ''));
      bar_span.dataset.bar = input.dataset.bar;
      recipe_line.classList.add('recipe-line');
      recipe_line.appendChild(bar_span);
      combo_wrapper.appendChild(recipe_line);
    }

    // Show the weights, if there is any
    if (recipe.length > 0) {
      for (let weight of recipe) {
        const separator_span = document.createElement('span'),
          separator_value = document.createTextNode(' + '),
          weight_span = document.createElement('span'),
          weight_value = document.createTextNode(weight.replace('.', ','));

        separator_span.appendChild(separator_value);
        separator_span.classList.add('separator');
        recipe_line.appendChild(separator_span);
        weight_span.appendChild(weight_value);
        weight_span.classList.add('weight');
        weight_span.dataset.weight = weight;
        recipe_line.appendChild(weight_span);
      }
    }

    // Dumbbell symbol, with a count when building a pair
    if (input.dataset.id != -1) {
      const symbol_wrapper = document.createElement('div');
      symbol_wrapper.classList.add('dumbbell-wrapper');
      symbol_wrapper.appendChild(createDumbbellSymbol(input.dataset.bar, recipe, Number(total_kg)));
      if (dumbbells > 1) {
        const count_span = document.createElement('span');
        count_span.classList.add('dumbbell-count');
        count_span.textContent = `× ${dumbbells}`;
        symbol_wrapper.appendChild(count_span);
      }
      combo_wrapper.appendChild(symbol_wrapper);
    }

    // If selected option has a weight, show the total
    if (!isNaN(parseFloat(total_kg))) {
      const per_dumbbell = `${total_lbs.replace('.', ',')} lbs / ${total_kg.replace('.', ',')} kg`;
      if (dumbbells > 1) {
        const pair_lbs = (Number(total_lbs) * 2).toFixed(1).replace('.', ','),
          pair_kg = String(Math.round(Number(total_kg) * 20) / 10).replace('.', ',');
        total_div.append(`Vikt per hantel: ${per_dumbbell}`, document.createElement('br'), `Paret totalt: ${pair_lbs} lbs / ${pair_kg} kg`);
      } else {
        total_div.append(`Total vikt: ${per_dumbbell}`);
      }
    }

    return combo_wrapper;
  };

  // Empty result: a placeholder box the same size as a combination, so nothing below moves.
  const showEmpty = function(text) {
    recipe_div.innerHTML = '';
    const placeholder = document.createElement('div');
    placeholder.classList.add('empty-state');
    placeholder.textContent = text || 'Välj önskad vikt';
    recipe_div.appendChild(placeholder);
    total_div.innerHTML = '&nbsp;';
  };

  // Shows the combination for an option and enables saving.
  const showOption = function(option) {
    recipe_div.innerHTML = createCombinationHtml(option).outerHTML;
    save_button.disabled = false;
  };

  // Re-renders selects when unit is changed
  for (let radio of all_radios) {
    radio.addEventListener('change', function() {
      renderSelects();
      changeLabel();
    });
  }

  // Remember the chosen unit between visits. Storage can be unavailable (private mode), so failures are ignored.
  const UNIT_STORAGE_KEY = 'viktraknaren.unit';

  const saveUnit = function(unit) {
    try {
      localStorage.setItem(UNIT_STORAGE_KEY, unit);
    } catch (e) {
      // Nothing to do: the page just starts in lbs next time.
    }
  };

  const restoreUnit = function() {
    let unit = null;
    try {
      unit = localStorage.getItem(UNIT_STORAGE_KEY);
    } catch (e) {
      return;
    }
    for (let radio of unit_radios) {
      if (radio.value === unit) {
        radio.checked = true;
      }
    }
  };

  for (let radio of unit_radios) {
    radio.addEventListener('change', function() {
      saveUnit(getRadio(unit_radios));
    });
  }

  // Switching between pair and single clears the current result, since availability changes.
  for (let radio of count_radios) {
    radio.addEventListener('change', function() {
      custom_input.value = '';
      findClosest(null);
    });
  }

  // Update the label for the all_bars select dynamically
  const updateAllBarsLabel = () => {
    const selectedBar = getRadio(bar_radios);
    const allBarsLabel = document.querySelector("label[for='all_bars']");
    if (selectedBar === 'alla') {
      allBarsLabel.textContent = 'Alla vikter';
    } else {
      allBarsLabel.textContent = `Vikter för ${selectedBar}`;
    }
  };

  // Add listener to update the label when bar selection changes
  for (let radio of bar_radios) {
    radio.addEventListener('change', function () {
      renderSelects();
      updateAllBarsLabel();
    });
  }

  // Initial label update
  updateAllBarsLabel();

  // Keep the unit label correct in the custom input
  const changeLabel = function() {
    const unit = getRadio(unit_radios);
    unit_label.innerText = unit;
  };

  // Listener that fetches and shows combination when select is changed.
  the_select.addEventListener('change', function(evt) {
    const id = evt.currentTarget.options.selectedIndex,
      option = evt.currentTarget.options[id];

    findClosest(null);

    if (id == 0) {
      save_button.disabled = true;
    } else {
      showOption(option);
    }
  });

  // Function for custom input.
  const findClosest = function(target) {
    if (target) {
      const unit = getRadio(unit_radios),
        valid_options = Array.from(the_select.options).filter(option => option.dataset.id != -1 && !option.disabled);
      let converted = 0;

      if (unit == 'lbs') {
        converted = (target * 0.45359237).toFixed(2).replace('.', ',') + ' kg';
      } else if (unit == 'kg') {
        converted = (target * 2.20462262).toFixed(2).replace('.', ',') + ' lbs';
      }

      input_div.innerText = target.toString().replace('.', ',') + ' ' + unit + ' ≈ ' + converted;

      if (valid_options.length == 0) {
        closest_div.innerText = 'Inga hantlar lediga';
        showEmpty('Inga hantlar lediga');
        save_button.disabled = true;
        return;
      }

      // Options are sorted by weight and then by fewest plates, so keeping the first match on ties prefers fewer plates.
      const closest_option = valid_options.reduce(function(prev, curr) {
        return Math.abs(curr.dataset[unit] - target) < Math.abs(prev.dataset[unit] - target) ? curr : prev;
      });

      closest_div.innerText = 'Närmaste hantelvikt är: ' + closest_option.dataset[unit].replace('.', ',') + ' ' + unit;

      showOption(closest_option);
    } else {
      // Clear all previous results if input is invalid
      input_div.innerHTML = '&nbsp;';
      closest_div.innerHTML = '&nbsp;';
      showEmpty();
      save_button.disabled = true;
    }
  };

  // Trigger for custom input
  custom_input.oninput = handleInput;
  function handleInput(evt) {
    if (!isNaN(parseFloat(evt.currentTarget.value))) {
      let target = evt.currentTarget.value;

      // Keep absurd input from producing absurd output.
      if (target > 100) {
        target = 100;
      }

      findClosest(target);
      the_select.value = '0';
    } else {
      findClosest(null);
    }
  }

  // Handle clicks in reference chart
  const references = document.querySelectorAll('.reference');
  for (let reference of references) {
    reference.addEventListener('click', function(evt) {
      const reference_weight = parseFloat(evt.currentTarget.dataset.lbs),
        input_event = new Event('input');

      unit_radio_lbs.checked = true;
      saveUnit('lbs');
      changeLabel();
      renderSelects();
      custom_input.value = reference_weight;
      custom_input.dispatchEvent(input_event);
    });
  }

  // Save current combo and disable conflicting options.
  document.querySelector('#save_combo').addEventListener('click', function(evt) {
    const current_combo = document.querySelector('#weight_combo_all .weight_combo.border');

    if (current_combo) {
      reset_button.style.display = 'block';
      document.querySelector('#saved_combos').appendChild(current_combo);
      custom_input.value = '';
      handleInput(evt);
      save_button.disabled = true;
      renderSelects();
    }
  });

  // Remove saved combos, hide button, re-render select
  reset_button.addEventListener('click', function() {
    const saved_combos = document.querySelectorAll('#saved_combos .weight_combo');

    saved_combos.forEach(saved_combo => {
      saved_combo.remove();
    });

    reset_button.style.display = 'none';
    renderSelects();
  });

  restoreUnit();
  renderSelects();
  changeLabel();
  showEmpty();
  custom_input.focus();
})();
